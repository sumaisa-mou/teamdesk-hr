<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use App\Models\FacilityGroup;
use App\Models\User;
use App\Services\FacilityService;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class FacilityController extends Controller
{
    public function index(Request $request, FacilityService $service): Response
    {
        $facilities = Facility::orderBy('id')->get();
        $selected = $facilities->firstWhere('id', (int) $request->query('facility')) ?? $facilities->first();

        $date = $this->parse($request->query('date'), 'Y-m-d') ?? today();
        $month = $this->parse($request->query('month'), 'Y-m') ?? today();

        $detail = null;
        $members = [];
        if ($selected) {
            $detail = $selected->isDaily() ? $service->dailyOverview($selected, $date) : $service->monthlyOverview($selected, $month);

            $excluded = $selected->excluded()->pluck('users.id');
            $members = User::where('is_active', true)->orderBy('name')->get(['id', 'name', 'designation'])
                ->map(fn (User $u) => [...$u->only(['id', 'name', 'designation']), 'enrolled' => ! $excluded->contains($u->id)])->all();
        }

        return Inertia::render('admin/facilities', [
            'facilities' => $facilities->map(fn (Facility $f) => [
                ...$f->only(['id', 'name', 'description', 'kind', 'group_size', 'unit_cost', 'leave_reduces', 'color', 'is_active']),
                'headline' => $f->is_active ? $service->headline($f) : null,
            ]),
            'selectedId' => $selected?->id,
            'detail' => $detail,
            'members' => $members,
            'board' => $selected && $selected->group_size > 1 ? $service->board($selected) : null,
            'date' => $date->toDateString(),
            'month' => $month->format('Y-m'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $facility = Facility::create($this->validated($request));

        return to_route('admin.facilities.index', ['facility' => $facility->id])->with('success', 'Facility added.');
    }

    public function update(Request $request, Facility $facility): RedirectResponse
    {
        $facility->update($this->validated($request, $facility));

        return back()->with('success', 'Facility updated.');
    }

    public function destroy(Facility $facility): RedirectResponse
    {
        $facility->delete();

        return to_route('admin.facilities.index')->with('success', 'Facility deleted.');
    }

    public function member(Request $request, Facility $facility, User $user): RedirectResponse
    {
        if ($request->boolean('enrolled')) {
            $facility->excluded()->detach($user->id);
        } else {
            $facility->excluded()->syncWithoutDetaching([$user->id]);
            DB::table('facility_group_user')->where('facility_id', $facility->id)->where('user_id', $user->id)->delete();
        }

        return back();
    }

    /** Lock a pair (or team) that shares one unit. */
    public function storeGroup(Request $request, Facility $facility): RedirectResponse
    {
        $data = $this->groupData($request, $facility);

        $group = $facility->groups()->create(['color' => $data['color'] ?? $this->nextColor($facility)]);
        $this->syncMembers($facility, $group, $data['user_ids']);

        return back()->with('success', 'Pair locked.');
    }

    public function updateGroup(Request $request, Facility $facility, FacilityGroup $group): RedirectResponse
    {
        abort_unless($group->facility_id === $facility->id, 404);
        $data = $this->groupData($request, $facility, $group);

        $group->update(['color' => $data['color'] ?? $group->color]);
        $this->syncMembers($facility, $group, $data['user_ids']);

        return back()->with('success', 'Pair updated.');
    }

    public function destroyGroup(Facility $facility, FacilityGroup $group): RedirectResponse
    {
        abort_unless($group->facility_id === $facility->id, 404);
        $group->delete();

        return back()->with('success', 'Pair unlocked.');
    }

    /** Lock every suggested (auto) group in one go. */
    public function autoGroups(Facility $facility, FacilityService $service): RedirectResponse
    {
        $auto = collect($service->board($facility)['groups'])->where('auto', true);

        foreach ($auto as $entry) {
            $group = $facility->groups()->create(['color' => $this->nextColor($facility)]);
            $this->syncMembers($facility, $group, collect($entry['members'])->pluck('id')->all());
        }

        return back()->with('success', $auto->count().' pair(s) locked.');
    }

    /** @return array{user_ids: list<int>, color?: string} */
    private function groupData(Request $request, Facility $facility, ?FacilityGroup $group = null): array
    {
        $enrolled = User::where('is_active', true)->whereDoesntHave('facilityExclusions', fn ($q) => $q->where('facilities.id', $facility->id))->pluck('id');

        $data = $request->validate([
            'user_ids' => ['required', 'array', 'min:1', 'max:'.$facility->group_size],
            'user_ids.*' => ['integer', Rule::in($enrolled->all())],
            'color' => ['nullable', Rule::in(FacilityGroup::COLORS)],
        ]);

        $taken = DB::table('facility_group_user')->where('facility_id', $facility->id)
            ->when($group, fn ($q) => $q->where('facility_group_id', '!=', $group->id))
            ->whereIn('user_id', $data['user_ids'])->exists();

        if ($taken) {
            throw ValidationException::withMessages(['user_ids' => 'Someone selected is already in another pair.']);
        }

        return $data;
    }

    /** @param list<int> $userIds */
    private function syncMembers(Facility $facility, FacilityGroup $group, array $userIds): void
    {
        $group->users()->sync(collect($userIds)->mapWithKeys(fn ($id) => [$id => ['facility_id' => $facility->id]])->all());
    }

    private function nextColor(Facility $facility): string
    {
        $used = $facility->groups()->pluck('color');

        return collect(FacilityGroup::COLORS)->first(fn ($c) => ! $used->contains($c))
            ?? FacilityGroup::COLORS[$used->count() % count(FacilityGroup::COLORS)];
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Facility $facility = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('facilities', 'name')->ignore($facility?->id)],
            'description' => ['nullable', 'string', 'max:300'],
            'kind' => ['required', 'in:daily,monthly'],
            'group_size' => ['required', 'integer', 'min:1', 'max:100'],
            'unit_cost' => ['nullable', 'numeric', 'min:0'],
            'leave_reduces' => ['required', 'boolean'],
            'color' => ['required', Rule::in(Facility::COLORS)],
            'is_active' => ['required', 'boolean'],
        ]);
    }

    private function parse(?string $value, string $format): ?CarbonInterface
    {
        $pattern = $format === 'Y-m' ? '/^\d{4}-\d{2}$/' : '/^\d{4}-\d{2}-\d{2}$/';

        return preg_match($pattern, (string) $value)
            ? Carbon::createFromFormat($format === 'Y-m' ? 'Y-m-d' : $format, $format === 'Y-m' ? $value.'-01' : $value)->startOfDay()
            : null;
    }
}
