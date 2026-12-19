import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const inventoryApiUrl = process.env.INVENTORY_API_URL;

    if (!inventoryApiUrl) {
      return NextResponse.json(
        {
          success: false,
          message: "INVENTORY_API_URL belum dikonfigurasi",
        },
        { status: 500 }
      );
    }

    const url = `${inventoryApiUrl.replace(/\/$/, "")}/api/v1/products`;

    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      result = null;
    }

    console.log("INVENTORY URL:", url);
    console.log("INVENTORY STATUS:", response.status);
    console.log("INVENTORY RESPONSE:", responseText);

    if (!response.ok || !result?.success) {
      return NextResponse.json(
        {
          success: false,
          message: result?.message || "Gagal mengambil produk dari Inventory",
          inventoryStatus: response.status,
          inventoryResponse: result || responseText,
        },
        { status: 502 }
      );
    }

    const products = Array.isArray(result.data) ? result.data : [];

    return NextResponse.json({
      success: true,
      data: products.filter(
        (product) => product.status === "ACTIVE"
      ),
    });
  } catch (error) {
    console.error("INVENTORY PRODUCTS PROXY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Server POS tidak dapat terhubung ke backend Inventory",
        error: error.message,
      },
      { status: 502 }
    );
  }
}