/**
 * PrintSlip — opens a print-friendly packing slip in a new tab.
 * No external dependencies; call openPrintSlip(order) anywhere.
 */
import type { OrderFull } from "./types";
import { money } from "@/lib/products";
import { methodLabel } from "@/lib/payment-info";

function fmt(t: number) {
  return new Date(t).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function buildSlipHTML(order: OrderFull): string {
  const rows = order.items
    .map(
      (i) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #eee">
          <strong>${i.name}</strong>${i.variantLabel ? ` <span style="color:#888">(${i.variantLabel})</span>` : ""}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:center">${i.qty}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right">${money(i.unitPrice)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:600">${money(i.qty * i.unitPrice)}</td>
      </tr>`,
    )
    .join("");

  const discountRow = order.discount
    ? `<tr><td colspan="3" style="padding:6px 8px;text-align:right;color:#888">Discount</td><td style="padding:6px 8px;text-align:right;color:#888">−${money(order.discount)}</td></tr>`
    : "";

  const shippingRow = `<tr><td colspan="3" style="padding:6px 8px;text-align:right;color:#888">Shipping</td><td style="padding:6px 8px;text-align:right;color:#888">${order.shipping ? money(order.shipping) : "Free"}</td></tr>`;

  const taxRow = order.tax
    ? `<tr><td colspan="3" style="padding:6px 8px;text-align:right;color:#888">Tax</td><td style="padding:6px 8px;text-align:right;color:#888">${money(order.tax)}</td></tr>`
    : "";

  const tracking = (order as Record<string, unknown>)["trackingNumber"]
    ? `<p style="margin:4px 0;font-size:13px"><strong>Tracking:</strong> ${(order as Record<string, unknown>)["trackingNumber"]} ${(order as Record<string, unknown>)["carrier"] ? `via ${(order as Record<string, unknown>)["carrier"]}` : ""}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Packing Slip · ${order.reference}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;600;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Manrope',sans-serif;font-size:14px;color:#1a1714;background:#fff;padding:40px;max-width:720px;margin:auto}
    .logo{font-family:'Instrument Serif',serif;font-size:28px;font-weight:400;letter-spacing:-0.02em;margin-bottom:4px}
    .logo em{font-style:italic;color:#fa6b38}
    .tagline{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.1em;margin-bottom:28px}
    h2{font-family:'Instrument Serif',serif;font-size:22px;font-weight:400;margin-bottom:16px;padding-bottom:10px;border-bottom:2px solid #1a1714}
    .meta{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:28px}
    .meta-block p{font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px;font-weight:600}
    .meta-block span{font-size:14px;color:#1a1714}
    table{width:100%;border-collapse:collapse;margin-bottom:16px}
    thead th{padding:10px 8px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#888;border-bottom:2px solid #eee}
    thead th:nth-child(2){text-align:center}
    thead th:nth-child(3),thead th:nth-child(4){text-align:right}
    .total-row td{padding:12px 8px;font-weight:700;font-size:16px;border-top:2px solid #1a1714}
    .total-row td:first-child{color:#888}
    .total-row td:last-child{text-align:right;color:#fa6b38}
    .footer{margin-top:36px;padding-top:16px;border-top:1px dashed #ddd;font-size:11px;color:#aaa;text-align:center}
    @media print{body{padding:20px}@page{margin:1cm}}
  </style>
</head>
<body>
  <div class="logo">Akoma <em>Market</em></div>
  <div class="tagline">Curated with heart · Packing Slip</div>

  <h2>Order ${order.reference}</h2>

  <div class="meta">
    <div class="meta-block">
      <p>Ship to</p>
      <span>
        ${order.customer.name}<br/>
        ${order.customer.address}<br/>
        ${order.customer.city}<br/>
        ${order.customer.phone}
      </span>
    </div>
    <div class="meta-block">
      <p>Order details</p>
      <span>
        Date: ${fmt(order.createdAt)}<br/>
        Payment: ${methodLabel[order.paymentMethod]}<br/>
        Status: ${order.fulfillmentStatus}
        ${tracking ? `<br/>${tracking.replace(/<[^>]+>/g, "")}` : ""}
      </span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th>Qty</th>
        <th>Unit price</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      ${discountRow}
      ${shippingRow}
      ${taxRow}
      <tr class="total-row">
        <td colspan="3">Total</td>
        <td>${money(order.total)}</td>
      </tr>
    </tfoot>
  </table>

  ${order.customer.note ? `<p style="margin-top:16px;padding:12px;background:#fafafa;border-radius:8px;font-size:13px"><strong>Customer note:</strong> ${order.customer.note}</p>` : ""}

  <div class="footer">
    Akoma Market · hello@akomamarket.com · Thank you for your order!<br/>
    Printed ${new Date().toLocaleString("en-GH")}
  </div>
  <script>window.onload=function(){window.print();}<\/script>
</body>
</html>`;
}

export function openPrintSlip(order: OrderFull) {
  const win = window.open("", "_blank", "width=800,height=900");
  if (!win) return;
  win.document.write(buildSlipHTML(order));
  win.document.close();
}

