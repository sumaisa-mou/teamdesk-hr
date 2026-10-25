<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leave_types', function (Blueprint $table) {
            $table->unsignedSmallInteger('days_per_year')->nullable()->change(); // null = no fixed total
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('period_cap_days')->nullable();        // e.g. 4
            $table->string('period_cap_unit')->nullable();                      // month | quarter | half_year
            $table->boolean('cap_exception_allowed')->default(false);           // admin may approve beyond the cap
            $table->unsignedSmallInteger('medical_after_days')->nullable();     // medical document needed from N days
            $table->boolean('overflow_unpaid')->default(false);                 // days beyond balance become unpaid
            $table->boolean('requires_clearance')->default(true);               // Team Lead clearance first
            $table->boolean('is_active')->default(true);
        });

        Schema::table('leave_requests', function (Blueprint $table) {
            $table->decimal('unpaid_days', 5, 1)->default(0);
            $table->boolean('exceeds_cap')->default(false);
            $table->boolean('lead_cleared')->default(false);
            $table->string('document_path')->nullable();
            $table->string('document_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('leave_requests', function (Blueprint $table) {
            $table->dropColumn(['unpaid_days', 'exceeds_cap', 'lead_cleared', 'document_path', 'document_name']);
        });

        Schema::table('leave_types', function (Blueprint $table) {
            $table->dropColumn(['description', 'period_cap_days', 'period_cap_unit', 'cap_exception_allowed', 'medical_after_days', 'overflow_unpaid', 'requires_clearance', 'is_active']);
        });
    }
};
