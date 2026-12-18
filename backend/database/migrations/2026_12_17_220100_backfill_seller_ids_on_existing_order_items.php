<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('order_items')->whereNull('seller_id')->whereNotNull('product_id')->orderBy('id')->chunkById(100, function ($items): void {
            foreach ($items as $item) {
                $sellerId = DB::table('products')->where('id', $item->product_id)->value('seller_id');
                if ($sellerId !== null) {
                    DB::table('order_items')->where('id', $item->id)->whereNull('seller_id')->update(['seller_id' => $sellerId]);
                }
            }
        });
    }

    public function down(): void
    {
        //
    }
};
