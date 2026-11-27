<?php

namespace Tests\Feature\Student;

use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

class CoursesPageTest extends TestCase
{
    use RefreshMongoDatabase;

    public function test_the_page_lists_courses_from_the_students_enrollments(): void
    {
        $student = User::factory()->create();
        $proctor = User::factory()->proctor()->create(['name' => 'Teacher Who']);

        Enrollment::factory()->create([
            'proctor_id' => (string) $proctor->getKey(),
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'year_level' => '3rd Year',
        ]);

        Enrollment::factory()->create([
            'proctor_id' => (string) $proctor->getKey(),
            'student_id' => (string) $student->getKey(),
            'subject' => 'Mobile Programming',
            'section' => 'BSIT-3A',
            'year_level' => '3rd Year',
        ]);

        $this->actingAs($student)
            ->get(route('student.courses.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('student/courses/index')
                ->has('courses', 2)
                ->where('courses.0.instructor', 'Teacher Who')
                ->where('courses.0.section', 'BSIT-3A')
                ->where('courses.0.year_level', '3rd Year'));
    }

    public function test_upcoming_examinations_are_grouped_under_their_course(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        Examination::factory()->create([
            'title' => 'Midterm Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        Examination::factory()->completed()->create([
            'title' => 'Old Quiz',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $this->actingAs($student)
            ->get(route('student.courses.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('courses', 1)
                ->where('courses.0.subject', 'Networking 2')
                ->has('courses.0.upcoming_examinations', 1)
                ->where('courses.0.upcoming_examinations.0.title', 'Midterm Exam'));
    }

    public function test_a_student_without_enrollments_sees_an_empty_list(): void
    {
        $student = User::factory()->create();

        $this->actingAs($student)
            ->get(route('student.courses.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('student/courses/index')->has('courses', 0));
    }

    public function test_proctors_cannot_open_the_student_courses_page(): void
    {
        $proctor = User::factory()->proctor()->create();

        $this->actingAs($proctor)
            ->get(route('student.courses.index'))
            ->assertForbidden();
    }
}
