
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDate } from "@/shared/utils/formatDate";

import styles from "@/frontend/css/report.module.css";

import Sidebar from "@/frontend/components/shared/Sidebar";
import Navbar from "@/frontend/components/shared/Navbar";
import Loading from "@/frontend/components/ui/Loading";

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
};

export default function ReportsPage() {
  const router = useRouter();

  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [user, setUser] = useState(null);

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);

  const [productError, setProductError] = useState("");
  const [transactionError, setTransactionError] = useState("");

  const [productSearch, setProductSearch] = useState("");
  const [transactionSearch, setTransactionSearch] = useState("");

  const [productPage, setProductPage] = useState(1);
  const [productLimit, setProductLimit] = useState(10);
  const [productPagination, setProductPagination] = useState({
    ...DEFAULT_PAGINATION,
  });

  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionLimit, setTransactionLimit] = useState(10);
  const [transactionPagination, setTransactionPagination] = useState({
    ...DEFAULT_PAGINATION,
  });

  const [startDateProduct, setStartDateProduct] = useState("");
  const [endDateProduct, setEndDateProduct] = useState("");
  const [appliedStartDateProduct, setAppliedStartDateProduct] =
    useState("");
  const [appliedEndDateProduct, setAppliedEndDateProduct] =
    useState("");

  const [startDateTransaction, setStartDateTransaction] = useState("");
  const [endDateTransaction, setEndDateTransaction] = useState("");
  const [appliedStartDateTransaction, setAppliedStartDateTransaction] =
    useState("");
  const [appliedEndDateTransaction, setAppliedEndDateTransaction] =
    useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const storedUser = localStorage.getItem("user");

      if (!storedUser) {
        setUser(null);
        return;
      }

      try {
        setUser(JSON.parse(storedUser));
      } catch (error) {
        console.error("USER DATA ERROR:", error);
        localStorage.removeItem("user");
        setUser(null);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      setLoadingProducts(true);
      setProductError("");

      const params = new URLSearchParams({
        page: String(productPage),
        limit: String(productLimit),
      });

      if (appliedStartDateProduct) {
        params.set("startDateProduct", appliedStartDateProduct);
      }

      if (appliedEndDateProduct) {
        params.set("endDateProduct", appliedEndDateProduct);
      }

      const response = await fetch(
        `/api/v1/products?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Gagal mengambil data produk"
        );
      }

      setProducts(Array.isArray(result.data) ? result.data : []);

      setProductPagination({
        ...DEFAULT_PAGINATION,
        limit: productLimit,
        ...(result.pagination || {}),
      });
    } catch (error) {
      console.error("PRODUCTS REPORT ERROR:", error);

      setProducts([]);
      setProductPagination({
        ...DEFAULT_PAGINATION,
        limit: productLimit,
      });
      setProductError(
        error.message || "Gagal mengambil data produk"
      );
    } finally {
      setLoadingProducts(false);
    }
  }, [
    productPage,
    productLimit,
    appliedStartDateProduct,
    appliedEndDateProduct,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchProducts();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchProducts]);

  const fetchTransactions = useCallback(async () => {
    try {
      setLoadingTransactions(true);
      setTransactionError("");

      const params = new URLSearchParams({
        page: String(transactionPage),
        limit: String(transactionLimit),
      });

      if (appliedStartDateTransaction) {
        params.set(
          "startDateTransaction",
          appliedStartDateTransaction
        );
      }

      if (appliedEndDateTransaction) {
        params.set(
          "endDateTransaction",
          appliedEndDateTransaction
        );
      }

      const response = await fetch(
        `/api/v1/transactions?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Gagal mengambil data transaksi"
        );
      }

      setTransactions(
        Array.isArray(result.data) ? result.data : []
      );

      setTransactionPagination({
        ...DEFAULT_PAGINATION,
        limit: transactionLimit,
        ...(result.pagination || {}),
      });
    } catch (error) {
      console.error("TRANSACTION REPORT ERROR:", error);

      setTransactions([]);
      setTransactionPagination({
        ...DEFAULT_PAGINATION,
        limit: transactionLimit,
      });
      setTransactionError(
        error.message || "Gagal mengambil data transaksi"
      );
    } finally {
      setLoadingTransactions(false);
    }
  }, [
    transactionPage,
    transactionLimit,
    appliedStartDateTransaction,
    appliedEndDateTransaction,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchTransactions();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchTransactions]);

  const filteredProducts = useMemo(() => {
    const keyword = productSearch.trim().toLowerCase();

    if (!keyword) return products;

    return products.filter((product) => {
      const searchableValues = [
        product.id,
        product.name,
        product.category,
        product.code,
        product.status,
      ];

      return searchableValues.some((value) =>
        String(value ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [products, productSearch]);

  const filteredTransactions = useMemo(() => {
    const keyword = transactionSearch.trim().toLowerCase();

    if (!keyword) return transactions;

    return transactions.filter((transaction) => {
      const searchableValues = [
        transaction.id,
        transaction.cashier?.username,
        transaction.paymentMethod,
        transaction.totalAmount,
        transaction.createdAt
          ? formatDate(transaction.createdAt)
          : "",
      ];

      return searchableValues.some((value) =>
        String(value ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [transactions, transactionSearch]);

  const formatPrice = (price) =>
    Number(price || 0).toLocaleString("id-ID");

  const totalProducts = filteredProducts.length;

  const totalStock = filteredProducts.reduce(
    (total, product) => total + Number(product.stock || 0),
    0
  );

  const lowStock = filteredProducts.filter((product) => {
    const stock = Number(product.stock || 0);
    return stock > 0 && stock <= 30;
  }).length;

  const emptyStock = filteredProducts.filter(
    (product) => Number(product.stock || 0) === 0
  ).length;

  const totalTransactions = filteredTransactions.length;

  const totalRevenue = filteredTransactions.reduce(
    (total, transaction) =>
      total + Number(transaction.totalAmount || 0),
    0
  );

  const handleFilterProduct = () => {
    if (
      startDateProduct &&
      endDateProduct &&
      startDateProduct > endDateProduct
    ) {
      setProductError(
        "Tanggal mulai tidak boleh lebih besar dari tanggal akhir."
      );
      return;
    }

    setProductError("");
    setProductPage(1);
    setAppliedStartDateProduct(startDateProduct);
    setAppliedEndDateProduct(endDateProduct);
  };

  const handleFilterTransaction = () => {
    if (
      startDateTransaction &&
      endDateTransaction &&
      startDateTransaction > endDateTransaction
    ) {
      setTransactionError(
        "Tanggal mulai tidak boleh lebih besar dari tanggal akhir."
      );
      return;
    }

    setTransactionError("");
    setTransactionPage(1);
    setAppliedStartDateTransaction(startDateTransaction);
    setAppliedEndDateTransaction(endDateTransaction);
  };

  const handleResetProduct = () => {
    setStartDateProduct("");
    setEndDateProduct("");
    setAppliedStartDateProduct("");
    setAppliedEndDateProduct("");
    setProductSearch("");
    setProductPage(1);
    setProductError("");
  };

  const handleResetTransaction = () => {
    setStartDateTransaction("");
    setEndDateTransaction("");
    setAppliedStartDateTransaction("");
    setAppliedEndDateTransaction("");
    setTransactionSearch("");
    setTransactionPage(1);
    setTransactionError("");
  };

  const handlePrint = (type) => {
    const params = new URLSearchParams();
    params.set("type", type);

    if (appliedStartDateProduct) {
      params.set("startDateProduct", appliedStartDateProduct);
    }

    if (appliedEndDateProduct) {
      params.set("endDateProduct", appliedEndDateProduct);
    }

    if (appliedStartDateTransaction) {
      params.set(
        "startDateTransaction",
        appliedStartDateTransaction
      );
    }

    if (appliedEndDateTransaction) {
      params.set(
        "endDateTransaction",
        appliedEndDateTransaction
      );
    }

    window.open(
      `/api/v1/reports/pdf?${params.toString()}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.replace("/auth/login");
  };

  return (
    <div className="app-shell">
      <div className={styles.noPrint}>
        <Sidebar role={user?.role || "cashier"} />
      </div>

      <div className="app-main">
        <div className={styles.noPrint}>
          <Navbar
            storeName="Toko Iqbal"
            userName={user?.username || "User"}
            userRole={user?.role || "cashier"}
            onLogout={handleLogout}
          />
        </div>

        <main className={styles.container}>
          <div className={styles.header}>
            <div>
              <h1 className={styles.title}>Laporan</h1>
              <p className={styles.subtitle}>
                Laporan produk dan transaksi Toko Iqbal
              </p>
            </div>

            <button
              type="button"
              className={styles.printButton}
              onClick={() => handlePrint("all")}
            >
              🖨️ Print Laporan
            </button>
          </div>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div>
                <h2>Laporan Produk</h2>
                <p>Ringkasan produk dan persediaan</p>
              </div>

              <button
                type="button"
                className={styles.printButton}
                onClick={() => handlePrint("product")}
              >
                🖨️ Print Produk
              </button>
            </div>

            <div className={styles.toolbar}>
              <div className={styles.filterContainer}>
                <div className={styles.filterGroup}>
                  <label htmlFor="startDateProduct">
                    Dari tanggal
                  </label>
                  <input
                    id="startDateProduct"
                    type="date"
                    value={startDateProduct}
                    onChange={(event) =>
                      setStartDateProduct(event.target.value)
                    }
                  />
                </div>

                <div className={styles.filterGroup}>
                  <label htmlFor="endDateProduct">
                    Sampai tanggal
                  </label>
                  <input
                    id="endDateProduct"
                    type="date"
                    value={endDateProduct}
                    onChange={(event) =>
                      setEndDateProduct(event.target.value)
                    }
                  />
                </div>

                <button
                  type="button"
                  className={styles.filterButton}
                  onClick={handleFilterProduct}
                >
                  Filter
                </button>

                <button
                  type="button"
                  className={styles.resetButton}
                  onClick={handleResetProduct}
                >
                  Reset
                </button>
              </div>

              <input
                type="search"
                className={styles.searchInput}
                placeholder="Cari produk..."
                aria-label="Cari produk"
                value={productSearch}
                onChange={(event) =>
                  setProductSearch(event.target.value)
                }
              />
            </div>

            <div className={styles.cardsProduct}>
              <div className={styles.cardProduct}>
                <span>Total Produk</span>
                <strong>
                  {loadingProducts ? (
                    <Loading text="" size="small" />
                  ) : (
                    totalProducts
                  )}
                </strong>
              </div>

              <div className={styles.cardProduct}>
                <span>Total Stok</span>
                <strong>
                  {loadingProducts ? (
                    <Loading text="" size="small" />
                  ) : (
                    totalStock
                  )}
                </strong>
              </div>

              <div className={styles.cardProduct}>
                <span>Stok Menipis</span>
                <strong>
                  {loadingProducts ? (
                    <Loading text="" size="small" />
                  ) : (
                    lowStock
                  )}
                </strong>
              </div>

              <div className={styles.cardProduct}>
                <span>Stok Habis</span>
                <strong>
                  {loadingProducts ? (
                    <Loading text="" size="small" />
                  ) : (
                    emptyStock
                  )}
                </strong>
              </div>
            </div>

            {productError && (
              <div className={styles.error}>{productError}</div>
            )}

            {loadingProducts ? (
              <div className={styles.message}>
                <Loading
                  text="Memuat data produk..."
                  size="medium"
                />
              </div>
            ) : !productError ? (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>ID</th>
                      <th>Produk</th>
                      <th>Kategori</th>
                      <th>Harga</th>
                      <th>Stok Terjual</th>
                      <th>Stok Tersisa</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className={styles.empty}>
                          {productSearch
                            ? "Produk tidak ditemukan."
                            : "Data produk tidak ada pada tanggal yang dipilih."}
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((product, index) => {
                        const stock = Number(product.stock || 0);

                        return (
                          <tr key={product.id}>
                            <td>
                              {(productPage - 1) * productLimit +
                                index +
                                1}
                            </td>
                            <td>{product.id}</td>
                            <td>
                              <strong>{product.name}</strong>
                            </td>
                            <td>
                              {product.category || "Tanpa kategori"}
                            </td>
                            <td>Rp {formatPrice(product.price)}</td>
                            <td>{product.soldStock || 0}</td>
                            <td>{stock}</td>
                            <td>
                              {stock === 0 ? (
                                <span className={styles.danger}>
                                  Stok Habis
                                </span>
                              ) : stock <= 30 ? (
                                <span className={styles.warning}>
                                  Stok Menipis
                                </span>
                              ) : (
                                <span className={styles.success}>
                                  Tersedia
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className={styles.pagination}>
              <button
                type="button"
                onClick={() =>
                  setProductPage((page) => Math.max(page - 1, 1))
                }
                disabled={productPage <= 1 || loadingProducts}
              >
                Previous
              </button>

              <span>
                Halaman {productPagination.page || productPage} dari{" "}
                {productPagination.totalPages || 1}
              </span>

              <button
                type="button"
                onClick={() => setProductPage((page) => page + 1)}
                disabled={
                  loadingProducts ||
                  productPagination.totalPages === 0 ||
                  productPage >= productPagination.totalPages
                }
              >
                Next
              </button>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div>
                <h2>Laporan Transaksi</h2>
                <p>Ringkasan transaksi penjualan</p>
              </div>

              <button
                type="button"
                className={styles.printButton}
                onClick={() => handlePrint("transaction")}
              >
                🖨️ Print Transaksi
              </button>
            </div>

            <div className={styles.toolbar}>
              <div className={styles.filterContainer}>
                <div className={styles.filterGroup}>
                  <label htmlFor="startDateTransaction">
                    Dari tanggal
                  </label>
                  <input
                    id="startDateTransaction"
                    type="date"
                    value={startDateTransaction}
                    onChange={(event) =>
                      setStartDateTransaction(event.target.value)
                    }
                  />
                </div>

                <div className={styles.filterGroup}>
                  <label htmlFor="endDateTransaction">
                    Sampai tanggal
                  </label>
                  <input
                    id="endDateTransaction"
                    type="date"
                    value={endDateTransaction}
                    onChange={(event) =>
                      setEndDateTransaction(event.target.value)
                    }
                  />
                </div>

                <button
                  type="button"
                  className={styles.filterButton}
                  onClick={handleFilterTransaction}
                >
                  Filter
                </button>

                <button
                  type="button"
                  className={styles.resetButton}
                  onClick={handleResetTransaction}
                >
                  Reset
                </button>
              </div>

              <input
                type="search"
                className={styles.searchInput}
                placeholder="Cari transaksi..."
                aria-label="Cari transaksi"
                value={transactionSearch}
                onChange={(event) =>
                  setTransactionSearch(event.target.value)
                }
              />
            </div>

            <div className={styles.cardsTransaction}>
              <div className={styles.cardTransaction}>
                <span>Total Transaksi</span>
                <strong>
                  {loadingTransactions ? (
                    <Loading text="" size="small" />
                  ) : (
                    totalTransactions
                  )}
                </strong>
              </div>

              <div className={styles.cardTransaction}>
                <span>Pendapatan</span>
                <strong>
                  {loadingTransactions ? (
                    <Loading text="" size="small" />
                  ) : (
                    <>Rp {formatPrice(totalRevenue)}</>
                  )}
                </strong>
              </div>
            </div>

            {transactionError && (
              <div className={styles.error}>
                {transactionError}
              </div>
            )}

            {loadingTransactions ? (
              <div className={styles.message}>
                <Loading
                  text="Memuat data transaksi..."
                  size="medium"
                />
              </div>
            ) : !transactionError ? (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>ID</th>
                      <th>Tanggal</th>
                      <th>Kasir</th>
                      <th>Total</th>
                      <th>Metode</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={styles.empty}>
                          {transactionSearch
                            ? "Transaksi tidak ditemukan."
                            : "Data transaksi tidak ada pada tanggal yang dipilih."}
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.map(
                        (transaction, index) => (
                          <tr key={transaction.id}>
                            <td>
                              {(transactionPage - 1) *
                                transactionLimit +
                                index +
                                1}
                            </td>
                            <td>{transaction.id}</td>
                            <td>
                              {transaction.createdAt
                                ? formatDate(transaction.createdAt)
                                : "-"}
                            </td>
                            <td>
                              {transaction.cashier?.username || "-"}
                            </td>
                            <td>
                              <strong>
                                Rp{" "}
                                {formatPrice(
                                  transaction.totalAmount
                                )}
                              </strong>
                            </td>
                            <td>
                              {transaction.paymentMethod || "-"}
                            </td>
                          </tr>
                        )
                      )
                    )}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className={styles.pagination}>
              <button
                type="button"
                onClick={() =>
                  setTransactionPage((page) =>
                    Math.max(page - 1, 1)
                  )
                }
                disabled={
                  transactionPage <= 1 || loadingTransactions
                }
              >
                Previous
              </button>

              <span>
                Halaman {transactionPagination.page || transactionPage}{" "}
                dari {transactionPagination.totalPages || 1}
              </span>

              <button
                type="button"
                onClick={() =>
                  setTransactionPage((page) => page + 1)
                }
                disabled={
                  loadingTransactions ||
                  transactionPagination.totalPages === 0 ||
                  transactionPage >=
                    transactionPagination.totalPages
                }
              >
                Next
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
