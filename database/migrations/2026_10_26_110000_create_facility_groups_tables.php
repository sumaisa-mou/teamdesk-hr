<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A locked pair/team that shares one unit of a facility (e.g. two people on one Claude seat).
        Schema::create('facility_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->string('color')->default('sky');
            $table->timestamps();
        });

        // facility_id is repeated here so the primary key guarantees one group per person per facility.
        Schema::create('facility_group_user', function (Blueprint $table) {
            $table->foreignId('facility_group_id')->constrained()->cascadeOnDelete();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['facility_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facility_group_user');
        Schema::dropIfExists('facility_groups');
    }
};
