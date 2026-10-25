<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reminders', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->string('title');
            $table->string('kind')->default('general');       // general | payslip
            $table->string('recurrence')->default('none');    // none | monthly (same day every month)
            $table->boolean('is_done')->default(false);       // one-off reminders only
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index('date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reminders');
    }
};
