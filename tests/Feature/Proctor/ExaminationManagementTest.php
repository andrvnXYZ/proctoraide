<?php

namespace Tests\Feature\Proctor;

use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\User;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

class ExaminationManagementTest extends TestCase
{
    use RefreshMongoDatabase;

    /**
     * @return array<string, string>
     */
    private function validPayload(): array
    {
        return [
            'title' => 'Midterm Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'mode' => Examination::MODE_ONLINE,
            'external_link' => 'https://forms.gle/proctoraide-demo',
            'scheduled_date' => now()->addDay()->format('Y-m-d'),
            'start_time' => '13:00',
            'end_time' => '14:00',
        ];
    }

    public function test_proctor_can_create_an_examination_with_an_access_code(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), $this->validPayload())
            ->assertRedirect(route('proctor.examinations.index'))
            ->assertSessionHas('success');

        $examination = Examination::first();

        $this->assertNotNull($examination);
        $this->assertSame('Midterm Exam', $examination->title);
        $this->assertSame((string) $proctor->getKey(), (string) $examination->proctor_id);
        $this->assertSame(Examination::STATUS_SCHEDULED, $examination->status);
        $this->assertSame(Examination::MODE_ONLINE, $examination->mode);
        $this->assertSame('https://forms.gle/proctoraide-demo', $examination->external_link);
        $this->assertMatchesRegularExpression('/^[A-Z2-9]{6}$/', $examination->access_code);
    }

    public function test_an_online_examination_requires_the_students_examination_link(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'external_link' => '',
            ])
            ->assertSessionHasErrors('external_link');

        $this->assertSame(0, Examination::count());
    }

    public function test_an_examination_link_must_be_a_full_http_url(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'external_link' => 'forms.gle/not-a-url',
            ])
            ->assertSessionHasErrors('external_link');

        $this->assertSame(0, Examination::count());
    }

    public function test_a_pen_and_paper_examination_is_saved_without_a_link(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'mode' => Examination::MODE_PAPER,
                'external_link' => 'https://forms.gle/ignored-for-paper',
            ])
            ->assertRedirect(route('proctor.examinations.index'))
            ->assertSessionHas('success');

        $examination = Examination::first();

        $this->assertNotNull($examination);
        $this->assertSame(Examination::MODE_PAPER, $examination->mode);
        $this->assertNull($examination->external_link);
    }

    public function test_examination_creation_is_validated_on_the_backend(): void
    {
        $proctor = User::factory()->proctor()->create();

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                'title' => '',
                'subject' => '',
                'section' => '',
                'scheduled_date' => 'not-a-date',
                'start_time' => '14:00',
                'end_time' => '13:00',
            ])
            ->assertSessionHasErrors(['title', 'subject', 'section', 'scheduled_date', 'end_time']);

        $this->assertSame(0, Examination::count());
    }

    public function test_end_time_must_be_after_start_time(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'start_time' => '14:00',
                'end_time' => '14:00',
            ])
            ->assertSessionHasErrors('end_time');

        $this->assertSame(0, Examination::count());
    }

    public function test_examination_must_use_a_section_and_subject_assigned_to_the_proctor(): void
    {
        $proctor = User::factory()->proctor()->create();
        $this->assignPair($proctor, 'Networking 2', 'BSIT-3A');

        // A section the proctor does not handle is rejected.
        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'subject' => 'Mobile Programming',
                'section' => 'BSIT-3B',
            ])
            ->assertSessionHasErrors('section');

        // A subject that is not offered to the chosen section is rejected too.
        $this->actingAs($proctor)
            ->post(route('proctor.examinations.store'), [
                ...$this->validPayload(),
                'subject' => 'Mobile Programming',
                'section' => 'BSIT-3A',
            ])
            ->assertSessionHasErrors('subject');

        $this->assertSame(0, Examination::count());
    }

    public function test_proctor_can_start_and_end_their_own_examination(): void
    {
        $proctor = User::factory()->proctor()->create();

        $examination = Examination::factory()->create([
            'proctor_id' => (string) $proctor->getKey(),
            'status' => Examination::STATUS_SCHEDULED,
        ]);

        $this->actingAs($proctor)
            ->patch(route('proctor.examinations.start', $examination))
            ->assertRedirect()
            ->assertSessionHas('success');

        $examination->refresh();
        $this->assertSame(Examination::STATUS_ONGOING, $examination->status);
        $this->assertNotNull($examination->started_at);

        $this->actingAs($proctor)
            ->patch(route('proctor.examinations.end', $examination))
            ->assertRedirect()
            ->assertSessionHas('success');

        $examination->refresh();
        $this->assertSame(Examination::STATUS_COMPLETED, $examination->status);
        $this->assertNotNull($examination->ended_at);
    }

    public function test_another_proctor_cannot_start_or_end_an_examination(): void
    {
        $owner = User::factory()->proctor()->create();
        $other = User::factory()->proctor()->create();

        $examination = Examination::factory()->create([
            'proctor_id' => (string) $owner->getKey(),
            'status' => Examination::STATUS_SCHEDULED,
        ]);

        $this->actingAs($other)
            ->patch(route('proctor.examinations.start', $examination))
            ->assertForbidden();

        $this->assertSame(Examination::STATUS_SCHEDULED, $examination->refresh()->status);
    }

    public function test_an_ongoing_examination_cannot_be_started_twice(): void
    {
        $proctor = User::factory()->proctor()->create();

        $examination = Examination::factory()->ongoing()->create([
            'proctor_id' => (string) $proctor->getKey(),
        ]);

        $this->actingAs($proctor)
            ->patch(route('proctor.examinations.start', $examination))
            ->assertRedirect()
            ->assertSessionHas('error');
    }

    private function assignPair(User $proctor, string $subject, string $section): Enrollment
    {
        return Enrollment::factory()->create([
            'proctor_id' => (string) $proctor->getKey(),
            'subject' => $subject,
            'section' => $section,
        ]);
    }
}
