<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facilities', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->text('description')->nullable();
            $table->string('kind'); // daily (counted every working day) | monthly (counted per month)
            $table->unsignedSmallInteger('group_size')->default(1); // employees sharing one unit
            $table->decimal('unit_cost', 10, 2)->nullable(); // per unit per day (daily) or per month (monthly)
            $table->boolean('leave_reduces')->default(true); // employees on leave don't count
            $table->string('color')->default('indigo');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Everyone is enrolled in every facility by default; rows here are opt-outs.
        Schema::create('facility_exclusions', function (Blueprint $table) {
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['facility_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facility_exclusions');
        Schema::dropIfExists('facilities');
    }
};
