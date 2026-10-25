<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leave_types', function (Blueprint $table) {
            $table->boolean('prorate_on_joining')->default(true);       // people joining mid-year get a share of the yearly total
            $table->string('proration_rounding')->default('nearest');   // nearest | up | down (whole days)
        });
    }

    public function down(): void
    {
        Schema::table('leave_types', function (Blueprint $table) {
            $table->dropColumn(['prorate_on_joining', 'proration_rounding']);
        });
    }
};
