
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

import {
  getProductById,
  updateProduct,
  deleteProduct,
  toggleProductStatus,
} from "@/backend/actions/product.action";

import { createAuditLog } from "@/backend/service/audit.service";
import { getClientIp } from "@/backend/utils/getClientIp";

async function getAuthenticatedUser() {
  const cookieStore = await cookies();

  const token = cookieStore.get("token")?.value;
  const posToken = cookieStore.get("pos_token")?.value;
  const authToken = token || posToken;

  if (!authToken) {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 }
      ),
    };
  }

  if (!process.env.JWT_SECRET) {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "JWT_SECRET belum dikonfigurasi",
        },
        { status: 500 }
      ),
    };
  }

  try {
    const decoded = jwt.verify(authToken, process.env.JWT_SECRET);

    if (
      !decoded ||
      typeof decoded !== "object" ||
      !decoded.id ||
      !decoded.role
    ) {
      throw new Error("Payload token tidak valid");
    }

    return {
      user: decoded,
      response: null,
    };
  } catch {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Token tidak valid atau sudah kedaluwarsa",
        },
        { status: 401 }
      ),
    };
  }
}

async function getProductId(params) {
  const { id } = await params;
  const productId = Number(id);

  if (!Number.isSafeInteger(productId) || productId <= 0) {
    return null;
  }

  return productId;
}

function isAdmin(role) {
  return ["admin", "super_admin"].includes(role);
}

function getProductResponse(product) {
  return {
    ...product,
    price: Number(product.price),
    stock: Number(product.stock || 0),
  };
}

async function writeAuditLog(request, user, product, action, details) {
  await createAuditLog({
    userId: user.id,
    username: user.username,
    role: user.role,
    action,
    entity: "Product",
    entityId: product.id,
    details,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") || null,
  });
}

export async function GET(request, { params }) {
  try {
    const auth = await getAuthenticatedUser();

    if (auth.response) {
      return auth.response;
    }

    const productId = await getProductId(params);

    if (!productId) {
      return NextResponse.json(
        {
          success: false,
          message: "ID produk tidak valid",
        },
        { status: 400 }
      );
    }

    const product = await getProductById(productId);

    if (!product) {
      return NextResponse.json(
        {
          success: false,
          message: "Produk tidak ditemukan",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: getProductResponse(product),
    });
  } catch (error) {
    console.error("GET PRODUCT BY ID ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Gagal mengambil produk",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await getAuthenticatedUser();

    if (auth.response) {
      return auth.response;
    }

    const { user } = auth;

    if (!isAdmin(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Hanya admin yang dapat mengubah produk",
        },
        { status: 403 }
      );
    }

    const productId = await getProductId(params);

    if (!productId) {
      return NextResponse.json(
        {
          success: false,
          message: "ID produk tidak valid",
        },
        { status: 400 }
      );
    }

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await request.json();

      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          {
            success: false,
            message: "Data JSON tidak valid",
          },
          { status: 400 }
        );
      }

      const product = await toggleProductStatus(
        productId,
        body.isActive
      );

      await writeAuditLog(
        request,
        user,
        product,
        body.isActive ? "ACTIVATE_PRODUCT" : "DEACTIVATE_PRODUCT",
        {
          name: product.name,
          isActive: product.isActive,
        }
      );

      return NextResponse.json({
        success: true,
        message: body.isActive
          ? "Produk berhasil diaktifkan"
          : "Produk berhasil dinonaktifkan",
        data: getProductResponse(product),
      });
    }

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();

      const name = formData.get("name");
      const price = formData.get("price");
      const stock = formData.get("stock");
      const category = formData.get("category");

      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json(
          {
            success: false,
            message: "Nama produk wajib diisi",
          },
          { status: 400 }
        );
      }

      const numericPrice = Number(price);
      const numericStock = Number(stock);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Harga produk tidak valid",
          },
          { status: 400 }
        );
      }

      if (!Number.isFinite(numericStock) || numericStock < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Stok produk tidak valid",
          },
          { status: 400 }
        );
      }

      const product = await updateProduct(productId, {
        name: name.trim(),
        price: numericPrice,
        stock: numericStock,
        category:
          typeof category === "string"
            ? category.trim()
            : null,
      });

      const image = formData.get("image");

      await writeAuditLog(
        request,
        user,
        product,
        "UPDATE_PRODUCT",
        {
          name: product.name,
          price: Number(product.price),
          stock: product.stock,
          category: product.category,
          isActive: product.isActive,
          imageUploaded:
            typeof File !== "undefined" &&
            image instanceof File &&
            image.size > 0,
        }
      );

      return NextResponse.json({
        success: true,
        message: "Produk berhasil diperbarui",
        data: getProductResponse(product),
      });
    }

    return NextResponse.json(
      {
        success: false,
        message: "Content-Type request tidak didukung",
      },
      { status: 415 }
    );
  } catch (error) {
    console.error("PATCH PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Gagal memperbarui produk",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await getAuthenticatedUser();

    if (auth.response) {
      return auth.response;
    }

    const { user } = auth;

    if (!isAdmin(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Hanya admin yang dapat menghapus produk",
        },
        { status: 403 }
      );
    }

    const productId = await getProductId(params);

    if (!productId) {
      return NextResponse.json(
        {
          success: false,
          message: "ID produk tidak valid",
        },
        { status: 400 }
      );
    }

    const product = await deleteProduct(productId);

    await writeAuditLog(
      request,
      user,
      product,
      "DELETE_PRODUCT",
      {
        name: product.name,
        price: Number(product.price),
        stock: Number(product.stock || 0),
        category: product.category,
        isActive: product.isActive,
        message: "Produk berhasil dinonaktifkan",
      }
    );

    return NextResponse.json({
      success: true,
      message: "Produk berhasil dinonaktifkan",
      data: getProductResponse(product),
    });
  } catch (error) {
    console.error("DELETE PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Gagal menghapus produk",
      },
      { status: 500 }
    );
  }
}
