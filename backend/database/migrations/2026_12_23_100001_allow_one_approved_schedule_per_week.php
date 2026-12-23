<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Any number of draft/proposed scenarios may exist for a week, but only one approved
     * schedule. ScheduleService::approve() checks it first for a readable message; this index
     * (PostgreSQL only, like the project's other raw SQL) also stops two approvals made at
     * the same moment.
     */
    public function up(): void
    {
        DB::statement("CREATE UNIQUE INDEX schedules_one_approved_per_week ON schedules (week_start_date) WHERE status = 'approved'");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX schedules_one_approved_per_week');
    }
};
