<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Admin-editable income tax rules, one set per taxpayer type and fiscal year (fiscal_year 2026 = July 2026 - June 2027).
        Schema::create('tax_rule_sets', function (Blueprint $table) {
            $table->id();
            $table->string('key');                       // male | female
            $table->unsignedSmallInteger('fiscal_year');
            $table->decimal('exempt_rate', 7, 4)->default(0.3333);          // exempt = min(income x rate, cap)
            $table->decimal('exempt_cap', 14, 2)->default(500000);
            $table->decimal('rebate_income_rate', 7, 4)->default(0.03);     // rebate (i): rate x taxable income
            $table->decimal('rebate_investment_rate', 7, 4)->default(0.15); // rebate (ii): rate x actual investment
            $table->decimal('rebate_cap', 14, 2)->default(1000000);         // rebate (iii)
            $table->decimal('min_tax', 12, 2)->default(5000);               // minimum yearly tax once above the threshold
            $table->decimal('min_tax_threshold', 14, 2)->default(0);
            $table->json('slabs');                       // [{width, rate}] ... last width null = the rest
            $table->timestamps();

            $table->unique(['key', 'fiscal_year']);
        });

        // Per employee, per fiscal year: the documents and figures that move their tax.
        Schema::create('tax_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('fiscal_year');
            $table->decimal('bonus', 14, 2)->default(0);
            $table->decimal('actual_investment', 14, 2)->default(0);        // Schedule-5 investment with proof
            $table->string('rebate_basis')->default('documented');          // documented | assumed
            $table->decimal('savings_certificate', 14, 2)->default(0);      // AIT credit
            $table->decimal('advance_tax_paid', 14, 2)->default(0);
            $table->decimal('tax_deducted_opening', 14, 2)->default(0);     // tax already deducted outside this system
            $table->decimal('monthly_tax_override', 12, 2)->nullable();     // fixed monthly tax instead of the calculation
            $table->string('notes')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'fiscal_year']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tax_profiles');
        Schema::dropIfExists('tax_rule_sets');
    }
};
