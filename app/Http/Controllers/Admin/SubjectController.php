<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SubjectController extends Controller
{
    public function index(): Response
    {
        $subjects = Subject::orderBy('section')
            ->orderBy('name')
            ->get()
            ->map(fn (Subject $subject) => [
                'id' => (string) $subject->getKey(),
                'name' => $subject->name,
                'section' => $subject->section,
            ])
            ->values();

        return Inertia::render('admin/subjects/index', [
            'subjects' => $subjects,
            'sections' => Subject::sections(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);

        $this->ensureUnique($data['name'], $data['section']);

        Subject::create($data);

        return back()->with('success', 'Subject created.');
    }

    public function update(Request $request, Subject $subject): RedirectResponse
    {
        $data = $this->validated($request);

        $this->ensureUnique($data['name'], $data['section'], $subject);

        $subject->update($data);

        return back()->with('success', 'Subject updated.');
    }

    public function destroy(Subject $subject): RedirectResponse
    {
        $subject->delete();

        return back()->with('success', 'Subject deleted.');
    }

    /**
     * @return array{name: string, section: string}
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'section' => ['required', 'string', 'min:1', 'max:80'],
        ], [
            'name.required' => 'Enter the subject or course name.',
            'section.required' => 'Choose the section this subject belongs to.',
        ]);

        return [
            'name' => trim($data['name']),
            'section' => trim($data['section']),
        ];
    }

    private function ensureUnique(string $name, string $section, ?Subject $ignore = null): void
    {
        $duplicate = Subject::where('section', $section)
            ->where('name', $name)
            ->get()
            ->contains(fn (Subject $subject) => (string) $subject->getKey() !== (string) $ignore?->getKey());

        if ($duplicate) {
            throw ValidationException::withMessages([
                'name' => 'This subject already exists in that section.',
            ]);
        }
    }
}
