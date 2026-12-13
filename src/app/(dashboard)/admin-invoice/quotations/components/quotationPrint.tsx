"use client";

import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import html2canvas from "html2canvas-pro";
import jsPDF from "jspdf";
import { FileDown, Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import QuotationNoteContent from "../notes/components/quotationContent/quotationNoteContent";

export default function QuotationPrint() {
  const { fetchApi, status } = useApi();
  const params = useParams();
  const quotationId = params?.quotationId;

  const invoiceRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  const fetchData = useCallback(async () => {
    if (status === "loading" || status === "unauthenticated" || !quotationId)
      return;

    try {
      setLoading(true);

      const res = await fetchApi(`/quotations/print/${quotationId}`);

      if (!res.ok) throw new Error("Gagal mengambil data quotation");

      const result = await res.json();
      setData(result.data || result);
    } catch (error) {
      console.error(error);
      toast.error("Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [quotationId, status, fetchApi]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // === UTILS: FORMAT CURRENCY DINAMIS ===
  const formatDynamicCurrency = (amount: string | number) => {
    const code = data?.currencyCode || "IDR";
    const numericAmount = Number(amount) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
    }).format(numericAmount);
  };

  const handleDownloadPDF = async () => {
    const element = invoiceRef.current;

    if (!element || isDownloading) return;

    try {
      setIsDownloading(true);

      toast.info("Sedang membuat PDF quotation...");

      // ==========================================
      // 1. WAIT FOR FONTS & IMAGES
      // ==========================================

      await document.fonts.ready;

      await Promise.all(
        Array.from(element.querySelectorAll("img")).map(async (img) => {
          if (img.complete) return;

          await new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), {
              once: true,
            });

            img.addEventListener("error", () => resolve(), {
              once: true,
            });
          });
        }),
      );

      // ==========================================
      // 2. GENERATE FULL CANVAS
      // ==========================================

      const canvas = await html2canvas(element, {
        scale: 1.5,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        windowWidth: Math.max(window.innerWidth, element.scrollWidth),
      });

      if (!canvas.width || !canvas.height) {
        throw new Error("Canvas quotation tidak valid.");
      }

      // ==========================================
      // 3. PDF CONFIGURATION
      // ==========================================

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const canvasWidth = canvas.width;
      const canvasHeight = canvas.height;

      const pageHeightPx = Math.floor((canvasWidth * pdfHeight) / pdfWidth);

      // Beri batas aman 8mm di bagian bawah
      // untuk semua halaman kecuali halaman terakhir.

      const safetyMarginPx = Math.floor((canvasWidth * 8) / pdfWidth);

      // ==========================================
      // 4. CALCULATE ELEMENT POSITIONS
      // ==========================================

      const elementRect = element.getBoundingClientRect();

      const scaleY = canvasHeight / elementRect.height;
      const scaleX = canvasWidth / elementRect.width;

      const getCanvasPosition = (htmlElement: Element) => {
        const rect = htmlElement.getBoundingClientRect();

        return {
          top: Math.max(0, Math.floor((rect.top - elementRect.top) * scaleY)),

          bottom: Math.min(
            canvasHeight,
            Math.ceil((rect.bottom - elementRect.top) * scaleY),
          ),
        };
      };

      // ==========================================
      // 5. COLLECT SAFE BREAK ELEMENTS
      // ==========================================

      const breakElements = Array.from(
        element.querySelectorAll(
          ["tr[data-pdf-row]", "[data-pdf-section]", "[data-pdf-note]"].join(
            ", ",
          ),
        ),
      );

      const blocks = breakElements
        .map((node) => {
          const position = getCanvasPosition(node);

          return {
            top: position.top,
            bottom: position.bottom,
            height: position.bottom - position.top,
          };
        })
        .filter(
          (block) =>
            block.height > 0 && block.top >= 0 && block.bottom <= canvasHeight,
        )
        .sort((a, b) => a.top - b.top);

      // ==========================================
      // 6. COLLECT PDF HYPERLINKS
      // ==========================================

      const pdfLinks = Array.from(
        element.querySelectorAll<HTMLAnchorElement>("a[data-pdf-link]"),
      ).map((anchor) => {
        const rect = anchor.getBoundingClientRect();

        return {
          url: anchor.dataset.pdfLink || anchor.href,

          x: (rect.left - elementRect.left) * scaleX,

          y: (rect.top - elementRect.top) * scaleY,

          width: rect.width * scaleX,

          height: rect.height * scaleY,
        };
      });

      // ==========================================
      // 7. SMART PAGE BREAK
      // ==========================================

      const pageStarts: number[] = [0];

      let currentY = 0;

      while (currentY < canvasHeight) {
        const remainingHeight = canvasHeight - currentY;

        // Seluruh sisa konten muat di halaman.
        // Tidak perlu membuat halaman tambahan.

        if (remainingHeight <= pageHeightPx) {
          break;
        }

        const targetY = Math.min(
          currentY + pageHeightPx - safetyMarginPx,
          canvasHeight,
        );

        let nextY = targetY;

        // Cari elemen yang sedang melewati batas halaman.

        const crossingBlocks = blocks.filter(
          (block) =>
            block.top < targetY &&
            block.bottom > targetY &&
            block.top > currentY &&
            block.height <= pageHeightPx - safetyMarginPx,
        );

        if (crossingBlocks.length > 0) {
          // Pilih posisi awal elemen yang paling atas
          // agar seluruh elemen tetap pada halaman berikutnya.

          const earliestBlock = crossingBlocks.reduce((earliest, block) =>
            block.top < earliest.top ? block : earliest,
          );

          nextY = earliestBlock.top;
        } else {
          // Jika tidak ada elemen yang melewati batas,
          // cari titik pemisahan aman terdekat.

          const candidates = blocks
            .map((block) => block.top)
            .filter(
              (position) =>
                position > currentY + pageHeightPx * 0.35 &&
                position <= targetY,
            )
            .sort((a, b) => b - a);

          if (candidates.length > 0) {
            const closestBreak = candidates[0];

            // Hindari ruang kosong berlebihan.
            if (targetY - closestBreak < pageHeightPx * 0.2) {
              nextY = closestBreak;
            }
          }
        }

        // Hindari halaman kosong atau loop tanpa akhir.
        // Elemen yang lebih tinggi dari satu halaman
        // tetap harus dibagi menggunakan batas halaman.

        if (nextY <= currentY + 1) {
          nextY = targetY;
        }

        if (nextY <= currentY) {
          throw new Error("Gagal menentukan pemisahan halaman PDF.");
        }

        pageStarts.push(nextY);

        currentY = nextY;
      }

      // ==========================================
      // 8. RENDER EACH PDF PAGE
      // ==========================================

      for (let pageIndex = 0; pageIndex < pageStarts.length; pageIndex++) {
        const startY = pageStarts[pageIndex];

        const endY =
          pageIndex + 1 < pageStarts.length
            ? pageStarts[pageIndex + 1]
            : canvasHeight;

        const sliceHeight = endY - startY;

        if (sliceHeight <= 0) continue;

        // Pastikan hasil tidak melebihi tinggi A4.

        if (sliceHeight > pageHeightPx) {
          throw new Error(
            `Tinggi halaman PDF ke-${pageIndex + 1} melebihi A4.`,
          );
        }

        const pageCanvas = document.createElement("canvas");

        pageCanvas.width = canvasWidth;
        pageCanvas.height = sliceHeight;

        const ctx = pageCanvas.getContext("2d");

        if (!ctx) {
          throw new Error("Gagal membuat canvas halaman PDF.");
        }

        // Background putih.

        ctx.fillStyle = "#ffffff";

        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

        // Ambil bagian canvas sesuai halaman.

        ctx.drawImage(
          canvas,
          0,
          startY,
          canvasWidth,
          sliceHeight,
          0,
          0,
          canvasWidth,
          sliceHeight,
        );

        const imgData = pageCanvas.toDataURL("image/jpeg", 0.85);

        const imgHeight = (sliceHeight * pdfWidth) / canvasWidth;

        if (pageIndex > 0) {
          pdf.addPage();
        }

        pdf.addImage(
          imgData,
          "JPEG",
          0,
          0,
          pdfWidth,
          imgHeight,
          undefined,
          "FAST",
        );

        // ==========================================
        // 9. RESTORE PRODUCT HYPERLINKS
        // ==========================================

        const mmPerPixel = pdfWidth / canvasWidth;

        for (const link of pdfLinks) {
          // Tambahkan hyperlink hanya apabila
          // seluruh area hyperlink berada pada halaman.

          if (link.y < startY || link.y + link.height > endY) {
            continue;
          }

          const xMm = link.x * mmPerPixel;
          const yMm = (link.y - startY) * mmPerPixel;
          const widthMm = link.width * mmPerPixel;
          const heightMm = link.height * mmPerPixel;
          if (widthMm <= 0 || heightMm <= 0) {
            continue;
          }

          pdf.link(xMm, yMm, widthMm, heightMm, {
            url: link.url,
          });
        }

        // Bersihkan canvas sementara.

        pageCanvas.width = 0;
        pageCanvas.height = 0;
      }

      // ==========================================
      // 10. SAVE PDF
      // ==========================================

      const fileName =
        `Quotation_${data?.quotationNumber || "Draft"}.pdf`.replace(
          /[\\/:"*?<>|]/g,
          "-",
        );

      pdf.save(fileName);

      toast.success(`PDF berhasil dibuat (${pdf.getNumberOfPages()} halaman).`);
    } catch (error) {
      console.error("[Quotation PDF Error]", error);

      toast.error("Gagal membuat PDF quotation.");
    } finally {
      setIsDownloading(false);
    }
  };
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!data) return <div>Data tidak ditemukan</div>;

  // =========================================================
  // PREPARE VARIABLES
  // =========================================================

  const salesName =
    data.sales?.name || data.createdBy?.name || "Goenakan Admin";
  const salesPhone = data.sales?.phone || "+62 888-0370-1081";
  const salesEmail =
    data.sales?.email || data.createdBy?.email || "goenakan.id@gmail.com";
  const signatureUrl = data.sales?.signatureUrl;

  let clientCompany = data.manualClientCompany || data.manualClientName || "-";
  let clientDept = "-";
  let clientPic = data.manualClientName || "-";
  let clientAddress = data.manualClientAddress || "-";
  let clientPhone = data.manualClientPhone || "-";

  if (data.client?.b2b) {
    clientCompany = data.client.b2b.companyName;
    clientDept = data.client.b2b.department?.name || "-";
    clientAddress = data.client.b2b.fullAddress || clientAddress;
    clientPhone = data.client.b2b.phone || clientPhone;

    if (data.pic) {
      const prefix = data.pic.prefix ? `${data.pic.prefix} ` : "";
      clientPic = `${prefix}${data.pic.name}`;
      if (data.pic.phone) {
        clientPhone = data.pic.phone;
      }
    }
  } else if (data.client?.b2c) {
    clientCompany = data.client.b2c.name;
    clientPic = "Personal";
    clientAddress = data.client.b2c.fullAddress || clientAddress;
    clientPhone = data.client.b2c.phone || clientPhone;
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center py-10">
      <div className="fixed top-5 right-5 z-50">
        <Button
          onClick={handleDownloadPDF}
          disabled={isDownloading}
          className="shadow-lg gap-2 bg-blue-600 hover:bg-blue-700 text-white">
          {isDownloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileDown className="h-4 w-4" />
          )}
          {isDownloading ? "Generating..." : "Download PDF"}
        </Button>
      </div>

      <div className="flex justify-center overflow-auto px-4 pb-10 w-full">
        <div
          id="invoice-content"
          ref={invoiceRef}
          className="bg-white text-[#1e293b] font-sans text-[13px] leading-relaxed relative box-border shadow-xl"
          style={{
            width: "210mm",
            minHeight: "297mm",
            padding: "15mm 15mm",
            display: "flex",
            flexDirection: "column",
          }}>
          <div className="flex-1">
            {/* 1. KOP SURAT */}
            <div className="w-full mb-8 border-b-2 border-gray-800 pb-4">
              <img
                src="/images/quotation-header.png"
                alt="Kop Surat Quotation"
                className="w-full h-auto object-contain max-h-32"
                crossOrigin="anonymous"
              />
            </div>
            {/* 2. HEADER INFO */}
            <div className="flex justify-between items-start mb-6 text-[12px] text-gray-900">
              <div className="flex flex-col">
                <table className="text-[12px] text-left">
                  <tbody>
                    <tr>
                      <td className="py-0.5 pr-4 align-top w-20">Phone</td>
                      <td className="py-0.5 align-top font-medium">
                        : {salesPhone} ({salesName.split(" ")[0]})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 align-top">E-mail</td>
                      <td className="py-0.5 align-top font-medium">
                        : {salesEmail}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 align-top">Qtn Date</td>
                      <td className="py-0.5 align-top font-medium">
                        :{" "}
                        {data.date
                          ? format(new Date(data.date), "dd MMMM yyyy", {
                              locale: idLocale,
                            })
                          : "-"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 align-top">Valid Until</td>
                      <td className="py-0.5 align-top font-medium">
                        :{" "}
                        {data.validUntil
                          ? format(new Date(data.validUntil), "dd MMMM yyyy", {
                              locale: idLocale,
                            })
                          : "-"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 align-top">Qtn No.</td>
                      <td className="py-0.5 align-top font-bold">
                        : {data.quotationNumber}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 align-top">Currency</td>
                      <td className="py-0.5 align-top font-bold text-blue-600">
                        : {data.currencyCode || "IDR"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            {/* 3. CUSTOMER INFO */}
            <div className="mb-8 w-[60%] border border-gray-300 p-4 rounded-sm bg-gray-50/50">
              <h2 className="text-[13px] font-bold text-gray-500 uppercase tracking-wide border-b border-gray-200 pb-1 mb-2">
                Customer
              </h2>
              <table className="text-[12px] w-full text-gray-900">
                <tbody>
                  <tr>
                    <td className="py-0.5 w-24 align-top">Name</td>
                    <td className="py-0.5 align-top font-bold uppercase">
                      : {clientCompany}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Department</td>
                    <td className="py-0.5 align-top">
                      : {clientDept !== "-" ? `${clientDept} ` : ""}
                      {clientPic !== "-" ? `(UP: ${clientPic})` : ""}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Phone</td>
                    <td className="py-0.5 align-top font-medium">
                      : {clientPhone}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Address</td>
                    <td className="py-0.5 align-top pr-4">: {clientAddress}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/* 4. PRODUCT TABLE UTAMA */}
            <div className="mb-8">
              <table className="w-full border-collapse border border-gray-800">
                <thead>
                  <tr className="bg-white text-center font-bold text-[11px] text-gray-900 border-b border-gray-800">
                    <th className="border-r border-gray-800 py-2 w-32">
                      Product Detail
                    </th>
                    <th className="border-r border-gray-800 py-2">
                      Product Specification
                    </th>
                    <th className="border-r border-gray-800 py-2 w-20">Qty</th>
                    <th className="py-2 w-32">Unit Price</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items?.map((item: any, index: number) => {
                    const imageUrl =
                      item.imageUrl ||
                      item.variant?.images?.[0]?.url ||
                      item.product?.images?.[0]?.url ||
                      null;

                    const productUrl =
                      item.productUrl ||
                      (item.product?.slug
                        ? `https://goenakan.id/en/products/${encodeURIComponent(item.product.slug)}`
                        : null);
                    const itemQty = Number(item.quantity) || 0;
                    const itemPrice = Number(item.unitPrice) || 0;
                    const tiers = Array.isArray(item.tiers) ? item.tiers : [];
                    const hasTiers = tiers.length > 0;
                    const basePrice = item.product?.basePrice
                      ? Number(item.product.basePrice)
                      : null;

                    return (
                      <tr
                        key={item.id || index}
                        data-pdf-row
                        className="align-top text-[11px] border-b border-gray-800">
                        {/* Kolom 1: Product Detail */}
                        <td className="border-r border-gray-800 p-2 text-center align-top">
                          <div className="flex flex-col items-center justify-start gap-2">
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={
                                  item.productName ||
                                  item.product?.name ||
                                  "Product Image"
                                }
                                className="w-24 h-24 object-contain mx-auto"
                                crossOrigin="anonymous"
                                referrerPolicy="no-referrer"
                                loading="eager"
                              />
                            ) : (
                              <div className="w-24 h-24 flex items-center justify-center bg-gray-50 border border-gray-200 text-gray-400 text-[10px] italic">
                                No Image
                              </div>
                            )}

                            {productUrl && (
                              <a
                                href={productUrl}
                                data-pdf-link={productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block text-[10px] text-blue-600 underline break-all">
                                View Product Page
                              </a>
                            )}
                          </div>
                        </td>

                        {/* Kolom 2: Product Specification */}
                        <td className="border-r border-gray-800 p-3 align-top text-gray-800">
                          {/* Product Name */}
                          <div className="font-bold text-[12px] mb-1">
                            {item.productName ||
                              item.product?.name ||
                              "Unnamed Product"}
                          </div>

                          {(() => {
                            const isManualProduct =
                              !item.productId && !item.product;

                            const description =
                              typeof item.description === "string"
                                ? item.description.trim()
                                : "";

                            const variantName =
                              typeof item.variant?.variantName === "string"
                                ? item.variant.variantName.trim()
                                : "";

                            const availableAttributes = Array.isArray(
                              item.product?.availableAttributes,
                            )
                              ? item.product.availableAttributes
                              : [];

                            // ==========================================
                            // 1. MANUAL PRODUCT
                            // ==========================================
                            if (isManualProduct) {
                              return (
                                <div className="space-y-1 text-[10px] text-gray-700">
                                  {description && (
                                    <div className="whitespace-pre-line wrap-break-words leading-relaxed">
                                      {description}
                                    </div>
                                  )}
                                </div>
                              );
                            }

                            // ==========================================
                            // 2. DATABASE PRODUCT
                            // ==========================================
                            return (
                              <div className="space-y-1 text-[10px] text-gray-700">
                                {/* Product Variant */}
                                {variantName && (
                                  <div className="wrap-break-words">
                                    <span className="font-semibold">
                                      Variant :{" "}
                                    </span>
                                    <span>{variantName}</span>
                                  </div>
                                )}

                                {/* Product Attributes */}
                                {availableAttributes.map(
                                  (attr: any, attrIdx: number) => {
                                    const values = Array.isArray(attr.values)
                                      ? attr.values
                                          .map((value: any) =>
                                            String(value.value ?? "").trim(),
                                          )
                                          .filter(Boolean)
                                      : [];

                                    if (values.length === 0) return null;

                                    const formattedValues = values.join(", ");

                                    return (
                                      <div
                                        key={attr.attributeId || attrIdx}
                                        className="wrap-break-words leading-relaxed">
                                        <span className="font-semibold">
                                          {attr.hasSelection
                                            ? `${attr.attributeName} : `
                                            : `Available in ${attr.attributeName} : `}
                                        </span>

                                        <span>{formattedValues}</span>
                                      </div>
                                    );
                                  },
                                )}

                                {/* Optional Product Description */}
                                {description &&
                                  !variantName &&
                                  availableAttributes.length === 0 && (
                                    <div className="whitespace-pre-line wrap-break-words leading-relaxed">
                                      {description}
                                    </div>
                                  )}
                              </div>
                            );
                          })()}

                          {/* Remarks */}
                          {item.remarks && (
                            <div className="mt-2 text-[10px] italic text-gray-500 bg-gray-50 p-1.5 rounded">
                              <span className="font-semibold text-gray-700 not-italic">
                                Note:{" "}
                              </span>
                              {item.remarks}
                            </div>
                          )}
                        </td>

                        {/* Kolom 3: Qty */}
                        <td className="border-r border-gray-800 p-3 text-center align-top font-medium text-[11px]">
                          {basePrice !== null && item.isPriceStartFrom && (
                            <div className="text-[10px] mb-1.5 pb-1 border-b border-transparent invisible">
                              Start from:
                              <div>{formatDynamicCurrency(basePrice)}</div>
                            </div>
                          )}

                          {hasTiers ? (
                            <div className="flex flex-col">
                              {tiers.map((tier: any, index: number) => (
                                <div
                                  key={tier.id || index}
                                  className="min-h-7 flex items-center justify-center whitespace-nowrap">
                                  {tier.quantityRange ||
                                    (tier.maxQuantity != null
                                      ? `${tier.minQuantity}-${tier.maxQuantity} unit`
                                      : `${tier.minQuantity}+ unit`)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div>{itemQty} unit</div>
                          )}
                        </td>

                        {/* Kolom 4: Unit Price */}
                        <td className="p-3 text-center align-top font-medium text-gray-800 text-[11px]">
                          {/* {basePrice !== null && item.isPriceStartFrom && (
                            <div className="text-[10px] text-gray-500 mb-1.5 pb-1 border-b border-gray-300">
                              Start from:
                              <div className="font-medium text-gray-800">
                                {formatDynamicCurrency(basePrice)}
                              </div>
                            </div>
                          )} */}

                          {hasTiers ? (
                            <div className="flex flex-col">
                              {tiers.map((tier: any, index: number) => (
                                <div
                                  key={tier.id || index}
                                  className="min-h-7 flex items-center justify-center whitespace-nowrap">
                                  {formatDynamicCurrency(tier.unitPrice)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div>{formatDynamicCurrency(itemPrice)}</div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* 5. NOTES */}
            <div data-pdf-section className="mb-10">
              <div className="font-bold text-[13px] uppercase mb-2 text-gray-800 border-b border-gray-800 inline-block pb-0.5">
                Notes
              </div>

              <div className="text-[11px] text-gray-700 leading-relaxed">
                {data.notes?.some(
                  (note: any) => note.category?.isPublic === true,
                ) ? (
                  <div className="space-y-3">
                    {data.notes
                      .filter((note: any) => note.category?.isPublic === true)
                      .map((note: any) => (
                        <div
                          key={note.id}
                          data-pdf-note
                          className="break-inside-avoid">
                          <QuotationNoteContent content={note.content} />
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="italic text-gray-400">Tidak ada catatan.</p>
                )}
              </div>
            </div>
          </div>

          {/* 6. FOOTER */}
          <div data-pdf-section className="mt-auto break-inside-avoid pt-4">
            <div className="flex justify-end text-center px-4">
              <div className="flex flex-col items-center">
                <div className="mb-4 text-[12px] font-medium">
                  Best Regards,
                </div>
                <div className="h-20 w-32 flex items-center justify-center -mb-2">
                  {signatureUrl ? (
                    <img
                      src={signatureUrl}
                      alt="Signature"
                      className="h-full w-auto object-contain opacity-80"
                      crossOrigin="anonymous"
                    />
                  ) : (
                    <div className="h-16 w-full"></div>
                  )}
                </div>
                <div className="font-bold text-[12px] underline mt-1">
                  {salesName}
                </div>
                <div className="text-[10px] font-bold text-[#475569]">
                  Goenakan Indonesia
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
