"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import Image from "next/image";

import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import formatCurrency from "@/shared/utils/formatCurrency";

import "../../css/PaymentModal.css";

export default function PaymentModal({
  open,
  onClose,
  total = 0,
  items = [],
  onConfirm,
}) {
  const [method, setMethod] = useState("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [loading, setLoading] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [qrLoading, setQrLoading] = useState(false);

  const receivedAmount = Number(cashReceived) || 0;
  const change = receivedAmount - total;

  const canConfirm =
    !loading &&
    (method === "qris"
      ? Boolean(qrCode) && !qrLoading
      : receivedAmount >= total);

  function resetForm() {
    setMethod("cash");
    setCashReceived("");
    setQrCode("");
    setQrLoading(false);
  }

  function handleClose() {
    if (loading) {
      return;
    }

    resetForm();
    onClose?.();
  }

  async function generateQRCode() {
    if (qrLoading || loading) {
      return;
    }

    try {
      setQrLoading(true);
      setQrCode("");

      const response = await fetch(
        "/api/v1/transactions/payments/qr",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            transactionId: crypto.randomUUID(),
            amount: Number(total),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal membuat QR pembayaran"
        );
      }

      if (!result.data?.qrCode) {
        throw new Error(
          "QR pembayaran tidak ditemukan pada respons server"
        );
      }

      setQrCode(result.data.qrCode);
    } catch (error) {
      console.error("QR ERROR:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal membuat QR pembayaran"
      );
    } finally {
      setQrLoading(false);
    }
  }

  async function handleConfirm() {
    if (loading) {
      return;
    }

    if (method === "cash" && receivedAmount < total) {
      toast.warning("Uang yang diterima belum mencukupi.");
      return;
    }

    if (method === "qris" && !qrCode) {
      toast.warning("Buat QR pembayaran terlebih dahulu.");
      return;
    }

    if (!items.length) {
      toast.warning("Keranjang masih kosong.");
      return;
    }

    setLoading(true);

    try {
      const idempotencyKey = crypto.randomUUID();

      const paymentData = {
        method,
        cashReceived: method === "cash" ? receivedAmount : 0,
        change:
          method === "cash"
            ? Math.max(change, 0)
            : 0,
        idempotencyKey,
      };

      await onConfirm?.(paymentData);

      resetForm();
    } catch (error) {
      console.error("PAYMENT ERROR:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memproses pembayaran."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSelectCash() {
    if (loading) {
      return;
    }

    setMethod("cash");
    setQrCode("");
  }

  function handleSelectQris() {
    if (loading) {
      return;
    }

    setMethod("qris");
    setCashReceived("");
    setQrCode("");

    generateQRCode();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Metode Pembayaran"
      width="sm"
    >
      <div className="payment-total">
        <span>Total Tagihan</span>

        <strong>
          {formatCurrency(total)}
        </strong>
      </div>

      <div className="payment-methods">
        <button
          type="button"
          disabled={loading}
          className={`payment-method ${
            method === "cash" ? "payment-method--active" : ""
          }`}
          onClick={handleSelectCash}
        >
          Tunai
        </button>

        <button
          type="button"
          disabled={loading}
          className={`payment-method ${
            method === "qris" ? "payment-method--active" : ""
          }`}
          onClick={handleSelectQris}
        >
          QRIS
        </button>
      </div>

      {method === "cash" ? (
        <div className="payment-cash">
          <Input
            label="Uang Diterima"
            type="number"
            placeholder="0"
            value={cashReceived}
            disabled={loading}
            onChange={(event) =>
              setCashReceived(event.target.value)
            }
          />

          <div className="payment-change-row">
            <span>Kembalian</span>

            <strong>
              {formatCurrency(Math.max(change, 0))}
            </strong>
          </div>

          {receivedAmount > 0 && receivedAmount < total && (
            <p
              style={{
                color: "#dc2626",
                fontSize: "13px",
                marginTop: "8px",
              }}
            >
              Uang kurang{" "}
              {formatCurrency(total - receivedAmount)}
            </p>
          )}
        </div>
      ) : (
        <div className="qris-payment">
          {qrLoading ? (
            <p>Membuat QR pembayaran...</p>
          ) : qrCode ? (
            <>
<Image
  src={qrCode}
  alt="QR Pembayaran"
  width={300}
  height={300}
  unoptimized
/>

              <p className="qris-payment__amount">
                {formatCurrency(total)}
              </p>

              <p className="qris-payment__description">
                Scan QR untuk melakukan pembayaran
              </p>

              <button
                type="button"
                onClick={generateQRCode}
                disabled={qrLoading || loading}
              >
                Buat QR Baru
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={generateQRCode}
              disabled={qrLoading || loading}
            >
              Buat QR Pembayaran
            </button>
          )}
        </div>
      )}

      <Button
        fullWidth
        size="lg"
        disabled={!canConfirm}
        onClick={handleConfirm}
      >
        {loading ? (
          <>
            <span className="payment-loading-spinner" />
            Memproses Pembayaran...
          </>
        ) : (
          "Konfirmasi Pembayaran"
        )}
      </Button>
    </Modal>
  );
}