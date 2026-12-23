<?php

namespace App\Modules\Scheduling\Http\Requests;

use App\Modules\Scheduling\DTOs\ScheduleData;
use Illuminate\Foundation\Http\FormRequest;

class StoreScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'week_start_date' => ['required', 'date_format:Y-m-d'],
            'label' => ['nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function toDto(): ScheduleData
    {
        return new ScheduleData(
            weekStartDate: $this->string('week_start_date')->toString(),
            createdBy: $this->user()->id,
            label: $this->filled('label') ? $this->string('label')->toString() : null,
            note: $this->filled('note') ? $this->string('note')->toString() : null,
        );
    }
}
