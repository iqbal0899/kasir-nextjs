"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { toast } from "react-toastify";

import { formatCurrency } from "@/shared/utils/formatCurrency";
import { formatDate } from "@/shared/utils/formatDate";

import styles from "@/frontend/css/transactions.module.css";

export default function TransactionPage() {
  const router = useRouter();

  const [transactions, setTransactions] = useState([]);

  // Loading halaman hanya untuk pertama kali
  const [loading, setLoading] = useState(true);

  // Loading khusus tabel
  const [tableLoading, setTableLoading] = useState(false);

  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);

  const limit = 10;

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });

  const [startDateTransaction, setStartDateTransaction] =
    useState("");

  const [endDateTransaction, setEndDateTransaction] =
    useState("");

  const [appliedStartDateTransaction, setAppliedStartDateTransaction] =
    useState("");

  const [appliedEndDateTransaction, setAppliedEndDateTransaction] =
    useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const hasLoadedRef = useRef(false);

  const pendingSuccessToastRef = useRef("");

  // =====================================================
  // FETCH TRANSACTIONS
  // =====================================================

  const fetchTransactions = useCallback(async ({
    initial = false,
    currentPage = 1,
    currentStartDateTransaction = "",
    currentEndDateTransaction = "",
    showSuccessToast = false,
    successMessage = "",
  } = {}) => {
    try {
      if (initial) {
        setLoading(true);
      } else {
        setTableLoading(true);
      }

      setError("");

      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(limit),
      });

      if (currentStartDateTransaction) {
        params.set("startDateTransaction", currentStartDateTransaction);
      }

      if (currentEndDateTransaction) {
        params.set("endDateTransaction", currentEndDateTransaction);
      }

      const response = await fetch(
        `/api/v1/transactions?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.message || "Gagal mengambil data transaksi"
        );
      }

      setTransactions(Array.isArray(result.data) ? result.data : []);
      setPagination(
        result.pagination || {
          page: currentPage,
          limit,
          total: 0,
          totalPages: 0,
        }
      );

      if (showSuccessToast && successMessage) {
        toast.success(successMessage);
      }
    } catch (error) {
      console.error("FETCH TRANSACTIONS ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Gagal mengambil data transaksi";

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  }, [limit]);

  // =====================================================
  // INITIAL FETCH + PAGINATION + APPLIED FILTERS
  // =====================================================

  useEffect(() => {
    const initial = !hasLoadedRef.current;

    const timer = setTimeout(() => {
      hasLoadedRef.current = true;

      const successMessage = pendingSuccessToastRef.current;
      pendingSuccessToastRef.current = "";

      fetchTransactions({
        initial,
        currentPage: page,
        currentStartDateTransaction: appliedStartDateTransaction,
        currentEndDateTransaction: appliedEndDateTransaction,
        showSuccessToast: Boolean(successMessage),
        successMessage,
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [
    page,
    appliedStartDateTransaction,
    appliedEndDateTransaction,
    reloadKey,
    fetchTransactions,
  ]);

  // =====================================================
  // FILTER
  // =====================================================

  const handleFilter = () => {
    if (
      startDateTransaction &&
      endDateTransaction &&
      startDateTransaction > endDateTransaction
    ) {
      toast.warning(
        "Tanggal mulai tidak boleh lebih besar dari tanggal akhir."
      );
      return;
    }

    setAppliedStartDateTransaction(startDateTransaction);
    setAppliedEndDateTransaction(endDateTransaction);
    pendingSuccessToastRef.current = "Filter transaksi berhasil diterapkan.";

    if (page !== 1) {
      setPage(1);
    }

    setReloadKey((previous) => previous + 1);
  };

  // =====================================================
  // RESET FILTER
  // =====================================================

  const handleResetFilter = () => {
    setStartDateTransaction("");
    setEndDateTransaction("");
    setAppliedStartDateTransaction("");
    setAppliedEndDateTransaction("");
    pendingSuccessToastRef.current = "Filter transaksi berhasil direset.";

    if (page !== 1) {
      setPage(1);
    }

    setReloadKey((previous) => previous + 1);
  };

  // =====================================================
  // REFRESH
  // =====================================================

  const handleRefresh = () => {
    pendingSuccessToastRef.current = "Data transaksi berhasil diperbarui.";
    setReloadKey((previous) => previous + 1);
  };

  // =====================================================
  // SEARCH
  // =====================================================

  const filteredTransactions = transactions.filter(
    (transaction) => {
      const keyword = search
        .toLowerCase()
        .trim();

      if (!keyword) {
        return true;
      }

      const id = String(
        transaction.id || ""
      ).toLowerCase();

      const username = String(
        transaction.cashier?.username || ""
      ).toLowerCase();

      const paymentMethod = String(
        transaction.paymentMethod || ""
      ).toLowerCase();

      return (
        id.includes(keyword) ||
        username.includes(keyword) ||
        paymentMethod.includes(keyword)
      );
    }
  );

  // =====================================================
  // DELETE
  // =====================================================

  const handleDelete = async (id) => {
    const confirmation =
      await Swal.fire({
        title: "Hapus transaksi?",
        text:
          "Transaksi yang dihapus tidak dapat dikembalikan.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya, Hapus",
        cancelButtonText: "Batal",
        reverseButtons: true,
        focusCancel: true,
      });

    if (!confirmation.isConfirmed) {
      return;
    }

    try {
      setTableLoading(true);

      const response = await fetch(
        `/api/v1/transactions/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.message ||
            "Gagal menghapus transaksi"
        );
      }

      toast.success("Transaksi berhasil dihapus.");

      if (transactions.length <= 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        setReloadKey((previous) => previous + 1);
      }
    } catch (error) {
      console.error(
        "DELETE TRANSACTION ERROR:",
        error
      );

      const message =
        error instanceof Error
          ? error.message
          : "Gagal menghapus transaksi.";

      setError(message);

      // Toast error
      toast.error(message);
    } finally {
      setTableLoading(false);
    }
  };

  // =====================================================
  // SUMMARY
  // =====================================================

  const totalTransaction =
    transactions.length;

  const totalSales =
    transactions.reduce(
      (total, transaction) =>
        total +
        Number(
          transaction.totalAmount || 0
        ),
      0
    );

  // =====================================================
  // INITIAL LOADING
  // =====================================================

  if (loading) {
    return (
      <main className={styles.container}>
        <div className={styles.message}>
          Memuat data transaksi...
        </div>
      </main>
    );
  }

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <main className={styles.container}>

      {/* HEADER */}

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            Transaksi
          </h1>

          <p className={styles.subtitle}>
            Kelola seluruh transaksi
            penjualan.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={handleRefresh}
          disabled={tableLoading}
        >
          {tableLoading
            ? "Memuat..."
            : "Refresh"}
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      {/* SUMMARY */}

      <div className={styles.summary}>
        <div className={styles.summaryCard}>
          <span>
            Transaksi di Halaman Ini
          </span>

          <strong>
            {totalTransaction}
          </strong>
        </div>

        <div className={styles.summaryCard}>
          <span>
            Penjualan di Halaman Ini
          </span>

          <strong>
            Rp {formatCurrency(totalSales)}
          </strong>
        </div>
      </div>

      {/* TOOLBAR */}

      <div className={styles.toolbar}>

        <div className={styles.filterContainer}>

          <div className={styles.filterGroup}>
            <label htmlFor="startDate">
              Dari tanggal
            </label>

            <input
              id="startDate"
              type="date"
              value={startDateTransaction}
              onChange={(e) =>
                setStartDateTransaction(
                  e.target.value
                )
              }
            />
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="endDate">
              Sampai tanggal
            </label>

            <input
              id="endDate"
              type="date"
              value={endDateTransaction}
              onChange={(e) =>
                setEndDateTransaction(
                  e.target.value
                )
              }
            />
          </div>

          <button
            type="button"
            className={styles.filterButton}
            onClick={handleFilter}
            disabled={tableLoading}
          >
            {tableLoading
              ? "Memuat..."
              : "Filter"}
          </button>

          <button
            type="button"
            className={styles.resetButton}
            onClick={handleResetFilter}
            disabled={tableLoading}
          >
            Reset
          </button>

        </div>

        <input
          type="text"
          className={styles.searchInput}
          placeholder="Cari transaksi..."
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />

      </div>

      {/* TABLE AREA */}

      <div className={styles.tableWrapper}>

        {tableLoading ? (

          <div className={styles.message}>
            Memuat transaksi...
          </div>

        ) : error ? (

          <div className={styles.message}>
            Gagal memuat transaksi.
          </div>

        ) : filteredTransactions.length === 0 ? (

          <div className={styles.message}>
            {search
              ? "Transaksi tidak ditemukan."
              : "Belum ada transaksi."}
          </div>

        ) : (

          <table className={styles.table}>

            <thead>
              <tr>
                <th>No.</th>
                <th>ID</th>
                <th>Tanggal</th>
                <th>Kasir</th>
                <th>Total</th>
                <th>Pembayaran</th>
                <th>Diterima</th>
                <th>Kembalian</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>

              {filteredTransactions.map(
                (transaction, index) => (

                  <tr
                    key={transaction.id}
                  >

                    <td>
                      {(page - 1) * limit + index + 1}
                    </td>

                    <td>
                      #{transaction.id}
                    </td>

                    <td>
                      {formatDate(
                        transaction.createdAt
                      )}
                    </td>

                    <td>
                      {transaction.cashier
                        ?.username || "-"}
                    </td>

                    <td
                      className={
                        styles.total
                      }
                    >
                      Rp{" "}
                      {formatCurrency(
                        transaction.totalAmount
                      )}
                    </td>

                    <td>
                      <span
                        className={
                          styles.paymentBadge
                        }
                      >
                        {transaction.paymentMethod ||
                          "-"}
                      </span>
                    </td>

                    <td>
                      Rp{" "}
                      {formatCurrency(
                        transaction.cashReceived
                      )}
                    </td>

                    <td>
                      Rp{" "}
                      {formatCurrency(
                        transaction.change
                      )}
                    </td>

                    <td>
                      <div
                        className={
                          styles.actions
                        }
                      >

                        <button
                          type="button"
                          className={
                            styles.detailButton
                          }
                          onClick={() =>
                            router.push(
                              `/dashboard/transactions/${transaction.id}`
                            )
                          }
                          disabled={tableLoading}
                        >
                          Detail
                        </button>

                        <button
                          type="button"
                          className={
                            styles.deleteButton
                          }
                          onClick={() =>
                            handleDelete(
                              transaction.id
                            )
                          }
                          disabled={tableLoading}
                        >
                          Hapus
                        </button>

                      </div>
                    </td>

                  </tr>

                )
              )}

            </tbody>

          </table>

        )}

      </div>

      {/* PAGINATION */}

      <div className={styles.pagination}>

        <button
          type="button"
          onClick={() =>
            setPage((prev) => Math.max(1, prev - 1))
          }
          disabled={
            page === 1 || tableLoading
          }
        >
          Previous
        </button>

        <span>
          Halaman {page} dari{" "}
          {pagination.totalPages}
        </span>

        <button
          type="button"
          onClick={() =>
            setPage((prev) => Math.min(pagination.totalPages, prev + 1))
          }
          disabled={
            page === pagination.totalPages ||
            pagination.totalPages === 0 ||
            tableLoading
          }
        >
          Next
        </button>

      </div>

    </main>
  );
}