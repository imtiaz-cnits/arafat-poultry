import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { getAccountByPaymentMethod } from "@/lib/financial-service";
import { logAudit, recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const orderId = BigInt(id);

    const order = await prisma.orders.findUnique({
      where: { id: orderId },
      include: {
        customers: true,
        order_details: {
          include: {
            products: {
              include: {
                units: true,
                categories: true,
              },
            },
          },
        },
        order_payment_details: true,
        challans: {
          select: {
            id: true,
            challan_no: true,
            challan_date: true,
            status: true,
          },
        },
        users: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ status: "fail", message: "Invoice not found" }, { status: 404 });
    }

    const subTotal = Number(order.sub_total || 0);
    const delivery = Number(order.delivery_charge || 0);
    const discount = Number(order.discount_amount || 0);
    const returnAdj = Number(order.return_adjustment_amount || 0);
    const netPayable = Math.max(0, subTotal + delivery - (discount + returnAdj));
    const paid = Number(order.paid_amount || 0);
    const due = Number(order.due_amount || 0);

    return NextResponse.json({
      status: "success",
      data: {
        id: Number(order.id),
        order_no: order.order_no,
        invoice_date: order.invoice_date ? order.invoice_date.toISOString().split("T")[0] : null,
        created_at: order.created_at,
        order_note: order.order_note,
        sub_total: subTotal,
        delivery_charge: delivery,
        discount_amount: discount,
        return_adjustment_amount: returnAdj,
        net_payable: netPayable,
        paid_amount: paid,
        due_amount: due,
        previous_due_amount: Number(order.previous_due_amount || 0),
        challan_status: order.challan_status || "NOT_REQUIRED",
        has_pending_tiles: order.order_details.some(
          (d) => d.stock_lifecycle_state === "PENDING_CHALLAN"
        ),
        has_challan: !!order.challans,
        has_tiles:
          order.challan_status !== "NOT_REQUIRED" ||
          !!order.challans ||
          order.order_details.some(
            (d) =>
              d.stock_lifecycle_state === "PENDING_CHALLAN" ||
              d.stock_lifecycle_state === "DEDUCTED_AT_CHALLAN" ||
              Boolean(d.products?.tile_size) ||
              Boolean(d.products?.sqft_per_box) ||
              (d.products?.product_name && d.products.product_name.toLowerCase().includes("tile")) ||
              (d.products?.categories?.category_name &&
                d.products.categories.category_name.toLowerCase().includes("tile"))
          ),
        challan: order.challans
          ? {
              id: Number(order.challans.id),
              challan_no: order.challans.challan_no,
              challan_date: order.challans.challan_date,
              status: order.challans.status,
            }
          : null,
        cashier: order.users?.name || "Admin",
        customer: order.customers
          ? {
              id: Number(order.customers.id),
              customer_id: order.customers.customer_id,
              customer_name: order.customers.customer_name,
              mobile: order.customers.mobile,
              address_details: order.customers.address_details,
              previous_due_amount: parseFloat(order.customers.previous_due_amount || "0"),
            }
          : null,
        details: order.order_details.map((d) => ({
          id: Number(d.id),
          product_id: Number(d.product_id),
          product_name: d.products?.product_name || "N/A",
          tile_size: d.products?.tile_size || null,
          sqft_per_box: d.products?.sqft_per_box ? parseFloat(d.products.sqft_per_box) : null,
          pcs_per_box: d.products?.pcs_per_box ? parseInt(d.products.pcs_per_box) : null,
          grade: d.products?.grade || null,
          category: d.products?.categories?.category_name || null,
          quantity: parseFloat(d.quantity || "0"),
          price: parseFloat(d.price || "0"),
          selling_price: parseFloat(d.selling_price || "0"),
          unit: d.products?.units?.unit_name || "Pcs",
          line_total: parseFloat(d.selling_price || "0") * parseFloat(d.quantity || "0"),
        })),
        payments: order.order_payment_details.map((pm) => ({
          id: Number(pm.id),
          paid_amount: Number(pm.paid_amount || 0),
          payment_method: pm.payment_method || "Cash",
          payment_status: pm.payment_status || "Paid",
          transaction_id: pm.transaction_id,
          date: pm.due_collection_date,
        })),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ status: "fail", message: error?.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const orderId = BigInt(id);

    const order = await prisma.orders.findUnique({
      where: { id: orderId },
      include: {
        customers: true,
        users: { select: { name: true, email: true } },
        order_details: {
          include: {
            products: {
              include: {
                units: true,
                categories: true,
              },
            },
          },
        },
        order_payment_details: true,
        product_returns: true,
        challans: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { status: "fail", message: "ইনভয়েস বা চালানটি পাওয়া যায়নি।" },
        { status: 404 }
      );
    }

    const orderNo = order.order_no || `ORD-${order.id}`;
    const subTotal = Number(order.sub_total || 0);
    const delivery = Number(order.delivery_charge || 0);
    const discount = Number(order.discount_amount || 0);
    const returnAdj = Number(order.return_adjustment_amount || 0);
    const netPayable = Math.max(0, Number((subTotal + delivery - (discount + returnAdj)).toFixed(2)));
    const totalPaid = Number(order.paid_amount || 0);
    const dueAmount = Number(order.due_amount || 0);

    const paymentMethod =
      order.order_payment_details.length > 0
        ? order.order_payment_details[0].payment_method || "Cash"
        : "Cash";
    const paymentStatus =
      dueAmount <= 0 ? "Paid" : totalPaid > 0 ? "Partial Paid" : "Due";

    const totalItems = order.order_details.reduce(
      (sum, item) => sum + parseFloat(item.quantity || "0"),
      0
    );

    // Capture full immutable snapshot BEFORE deleting (for Super Admin Deleted Invoices archive)
    const deletedSnapshot = {
      id: Number(order.id),
      order_no: orderNo,
      invoice_date: order.invoice_date ? order.invoice_date.toISOString().split("T")[0] : null,
      created_at: order.created_at ? order.created_at.toISOString() : null,
      deleted_at: new Date().toISOString(),
      deleted_by_id: Number(authResult.user.id),
      deleted_by_name: authResult.user.name || "Admin",
      deleted_by_role: authResult.user.role || "admin",
      customer_id: order.customer_id ? Number(order.customer_id) : null,
      customer_name: order.customers?.customer_name || "Walk-in Customer",
      customer_mobile: order.customers?.mobile || "",
      customer_address: order.customers?.address_details || "",
      cashier: order.users?.name || "Admin",
      sub_total: subTotal,
      delivery_charge: delivery,
      discount_amount: discount,
      return_adjustment_amount: returnAdj,
      net_payable: netPayable,
      paid_amount: totalPaid,
      due_amount: dueAmount,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      total_items: totalItems,
      order_note: order.order_note || null,
      details: order.order_details.map((d) => ({
        id: Number(d.id),
        product_id: Number(d.product_id),
        product_name: d.products?.product_name || "N/A",
        category: d.products?.categories?.category_name || null,
        surface_finish: d.products?.surface_finish || null,
        quantity: parseFloat(d.quantity || "0"),
        price: parseFloat(d.price || "0"),
        selling_price: parseFloat(d.selling_price || "0"),
        unit: d.products?.units?.unit_name || "Pcs",
        line_total: Number((parseFloat(d.selling_price || "0") * parseFloat(d.quantity || "0")).toFixed(2)),
      })),
      payments: order.order_payment_details.map((p) => ({
        id: Number(p.id),
        paid_amount: Number(p.paid_amount || 0),
        payment_method: p.payment_method || "Cash",
        payment_status: p.payment_status || "Paid",
        transaction_id: p.transaction_id || null,
        date: p.due_collection_date || null,
      })),
    };

    // Full Atomic Reversal across Stock, Flocks, Eggs, Fish, Customer Ledger, Customer Due & Financial Accounts
    await prisma.$transaction(async (tx) => {
      // Load all SALE_OUTWARD stock movements linked to this order for exact unit/stock restoration
      const orderStockMovements = await tx.stock_movements.findMany({
        where: {
          movement_type: "SALE_OUTWARD",
          OR: [
            { reference_type: "ORDER", reference_id: order.id },
            { reference_no: orderNo },
          ],
        },
        orderBy: { id: "asc" },
      });

      // Track any previously returned qty per product so we don't double-restore returned items
      const returnedQtyByProduct = new Map<number, number>();
      for (const ret of order.product_returns || []) {
        const pid = Number(ret.product_id);
        const rQty = parseFloat(String(ret.quantity || "0")) || 0;
        returnedQtyByProduct.set(pid, (returnedQtyByProduct.get(pid) || 0) + rQty);
      }

      // 1. Restore Stock & Farm Inventory per Order Line Item
      const restoredEggProductIds = new Set<number>();
      for (const d of order.order_details) {
        if (d.stock_lifecycle_state && d.stock_lifecycle_state !== "DEDUCTED_AT_INVOICE") {
          continue;
        }
        const prodId = Number(d.product_id);
        const prod = await tx.products.findUnique({
          where: { id: d.product_id },
          select: { id: true, quantity: true, surface_finish: true },
        });
        if (!prod) continue;

        const sf = prod.surface_finish || "";
        const rawLineQty = parseFloat(String(d.quantity || "0")) || 0;
        const alreadyReturned = returnedQtyByProduct.get(prodId) || 0;

        // Find matching stock_movement(s) for this product & order
        const matchingMoves = orderStockMovements.filter(
          (m) => Number(m.product_id) === prodId
        );

        // Case A: Unified Egg Stock (avoid double-counting dual movements)
        if (sf === "EGG_UNIFIED" || sf.startsWith("EGG_GRADE:") || sf === "EGG_BROKEN") {
          // deductUnifiedEggStock records a movement with note "বিক্রয় মেমো #..." OR POS Sale Order movement
          const primaryEggMove =
            matchingMoves.find((m) => (m.note || "").includes("বিক্রয় মেমো")) ||
            matchingMoves[0];
          const piecesSold = primaryEggMove
            ? Number(primaryEggMove.quantity || 0)
            : rawLineQty;
          const netRestore = Math.max(0, piecesSold - alreadyReturned);
          if (netRestore > 0 && !restoredEggProductIds.has(prodId)) {
            const curQty = parseFloat(prod.quantity || "0") || 0;
            await tx.products.update({
              where: { id: prod.id },
              data: { quantity: String(Math.round(curQty + netRestore)) },
            });
            restoredEggProductIds.add(prodId);
          }
          continue;
        }

        // Case B: Poultry Flock (Chicken Shed)
        if (sf.startsWith("FLOCK:")) {
          const fidStr = sf.slice(6).trim();
          const moveWithTag = matchingMoves.find((m) => /\[SOLD_PCS:(\d+)\]/.test(m.note || ""));
          const pcsMatch = moveWithTag?.note?.match(/\[SOLD_PCS:(\d+)\]/);
          const birdsSold = pcsMatch ? parseInt(pcsMatch[1], 10) : Math.round(rawLineQty);
          const netBirdsRestore = Math.max(0, birdsSold - Math.round(alreadyReturned));

          if (fidStr && !isNaN(Number(fidStr)) && netBirdsRestore > 0) {
            const flock = await tx.poultry_flocks.findUnique({ where: { id: BigInt(fidStr) } });
            if (flock) {
              const restoredBirds = flock.current_birds_count + netBirdsRestore;
              await tx.poultry_flocks.update({
                where: { id: flock.id },
                data: { current_birds_count: restoredBirds },
              });
              await tx.products.update({
                where: { id: prod.id },
                data: { quantity: String(restoredBirds) },
              });
            }
          }
          continue;
        }

        // Case C: Fish Manual or Fish Batch (handled via fish_harvests reversal below)
        if (sf.startsWith("FISH_MANUAL:") || sf.startsWith("FISH_BATCH:")) {
          continue;
        }

        // Case D: Standard Product (Feed, Medicine, General Stock)
        const moveQty =
          matchingMoves.length > 0
            ? Number(matchingMoves[0].quantity || 0)
            : rawLineQty;
        const netRestore = Math.max(0, Number((moveQty - alreadyReturned).toFixed(3)));
        if (netRestore > 0) {
          const curQty = parseFloat(prod.quantity || "0") || 0;
          await tx.products.update({
            where: { id: prod.id },
            data: { quantity: Number((curQty + netRestore).toFixed(3)).toString() },
          });
        }
      }

      // 2. Revert & Delete linked Fish Harvests (for both Fish Manual and Fish Batch sales)
      const linkedHarvests = await tx.fish_harvests.findMany({
        where: {
          OR: [
            { harvest_no: orderNo },
            { harvest_no: { startsWith: `${orderNo}-` } },
          ],
        },
      });
      for (const fh of linkedHarvests) {
        const isManualFish = Boolean(fh.note && fh.note.includes("[FISH_SALE_META:"));
        if (!isManualFish) {
          const batch = await tx.fish_batches.findUnique({ where: { id: fh.batch_id } });
          if (batch) {
            const restoredCount = batch.current_fish_count + fh.fish_count;
            const restoredHarvestedKg = Math.max(
              0,
              Number(batch.total_harvested_kg) - Number(fh.total_weight_kg)
            );
            const restoredHarvestedCost = Math.max(
              0,
              Number(batch.total_harvested_cost) - Number(fh.cost_allocated)
            );
            const avgWeightG = Number(batch.latest_avg_weight_g || 500);
            const restoredBiomassKg = Number(((restoredCount * avgWeightG) / 1000).toFixed(3));
            await tx.fish_batches.update({
              where: { id: batch.id },
              data: {
                current_fish_count: restoredCount,
                estimated_biomass_kg: new Prisma.Decimal(restoredBiomassKg.toFixed(3)),
                total_harvested_count: Math.max(0, batch.total_harvested_count - fh.fish_count),
                total_harvested_kg: new Prisma.Decimal(restoredHarvestedKg.toFixed(3)),
                total_harvested_cost: new Prisma.Decimal(restoredHarvestedCost.toFixed(2)),
                status: "ACTIVE",
              },
            });
            await tx.products.update({
              where: { id: fh.product_id },
              data: { quantity: String(restoredBiomassKg) },
            });
          }
        }
        await tx.fish_harvests.delete({ where: { id: fh.id } });
      }

      // 3. Delete all stock_movements created by this order so sales/stock reports stay 100% consistent
      await tx.stock_movements.deleteMany({
        where: {
          OR: [
            { reference_type: "ORDER", reference_id: order.id },
            { reference_no: orderNo },
          ],
        },
      });

      // 4. Revert Financial Accounts & Delete Financial Transactions for payments on this order
      const linkedFinTxns = await tx.financial_transactions.findMany({
        where: {
          OR: [
            { reference_type: "SALE_PAYMENT", reference_id: order.id },
            { reference_type: "SALE_PAYMENT", reference_no: orderNo },
            {
              reference_type: "DUE_COLLECTION",
              note: { contains: orderNo },
            },
          ],
        },
      });

      let reversedFinancialTotal = 0;
      const exclusiveDueCollectionIds: bigint[] = [];

      for (const ft of linkedFinTxns) {
        const amt = Number(ft.amount || 0);
        if (amt > 0 && ft.transaction_type === "INFLOW") {
          await tx.financial_accounts.update({
            where: { id: ft.account_id },
            data: { balance: { decrement: new Prisma.Decimal(amt.toFixed(2)) } },
          });
          reversedFinancialTotal += amt;
        }
        if (ft.reference_type === "DUE_COLLECTION" && ft.reference_id) {
          exclusiveDueCollectionIds.push(ft.reference_id);
        }
        await tx.financial_transactions.delete({ where: { id: ft.id } });
      }

      // Fallback: if legacy order had paid_amount > 0 without a financial_transactions row
      if (linkedFinTxns.length === 0 && totalPaid > 0) {
        try {
          const fallbackAcc = await getAccountByPaymentMethod(paymentMethod, tx);
          if (fallbackAcc) {
            await tx.financial_accounts.update({
              where: { id: fallbackAcc.id },
              data: { balance: { decrement: new Prisma.Decimal(totalPaid.toFixed(2)) } },
            });
          }
        } catch {}
      }

      // 5. Revert Customer Due Balance & Clean up Customer Party Ledger Entries
      if (order.customer_id) {
        const customer = await tx.customers.findUnique({ where: { id: order.customer_id } });
        if (customer && dueAmount > 0) {
          const currentDue = parseFloat(customer.previous_due_amount || "0") || 0;
          const newDue = Number(Math.max(0, currentDue - dueAmount).toFixed(2));
          await tx.customers.update({
            where: { id: order.customer_id },
            data: { previous_due_amount: newDue.toFixed(2) },
          });
        }

        // Delete order ledger entry + any exclusive due collection ledger/payment rows tied to this order
        await tx.party_ledger_entries.deleteMany({
          where: {
            party_type: "CUSTOMER",
            customer_id: order.customer_id,
            OR: [
              { reference_type: "ORDER", reference_id: order.id },
              { reference_no: orderNo },
              ...(exclusiveDueCollectionIds.length > 0
                ? [{ reference_type: "DUE_COLLECTION", reference_id: { in: exclusiveDueCollectionIds } }]
                : []),
            ],
          },
        });

        if (exclusiveDueCollectionIds.length > 0) {
          await tx.customer_payment_details.deleteMany({
            where: { id: { in: exclusiveDueCollectionIds } },
          });
        }
      }

      // 6. Delete linked Challans, Product Returns, Payments, Order Details, and Order
      if (order.challans) {
        await tx.challan_items.deleteMany({ where: { challan_id: order.challans.id } });
        await tx.challans.delete({ where: { id: order.challans.id } });
      }
      if (order.product_returns && order.product_returns.length > 0) {
        await tx.product_returns.deleteMany({ where: { order_id: order.id } });
      }
      await tx.order_payment_details.deleteMany({ where: { order_id: order.id } });
      await tx.order_details.deleteMany({ where: { order_id: order.id } });
      await tx.orders.delete({ where: { id: order.id } });

      // 7. Archive Full Deleted Invoice Snapshot in audit_logs for Super Admin Deleted Tab
      await logAudit(
        {
          userId: authResult.user.id,
          action: "DELETE",
          entityType: "DELETED_INVOICE",
          entityId: String(order.id),
          oldValues: deletedSnapshot,
          newValues: {
            description: `Deleted invoice #${orderNo} (${deletedSnapshot.customer_name}, Total: ৳${netPayable}, Paid reversed: ৳${totalPaid}, Due reversed: ৳${dueAmount}) and restored all stock/accounts`,
            order_no: orderNo,
            net_payable: netPayable,
            paid_reversed: totalPaid,
            due_reversed: dueAmount,
            financial_reversed: reversedFinancialTotal,
          },
        },
        tx
      );

      try {
        await recordActivity({
          req,
          userId: authResult.user.id,
          action: "DELETE",
          module: "Sales & Invoicing",
          entityId: orderNo,
          description: `Deleted invoice #${orderNo} (${deletedSnapshot.customer_name}, ৳${netPayable}) and reversed stock, customer ledger & accounts`,
          tx,
        });
      } catch {}
    });

    return NextResponse.json({
      status: "success",
      message:
        "চালানটি সফলভাবে মুছে ফেলা হয়েছে এবং সংশ্লিষ্ট সকল পণ্য স্টক, কাস্টমার লেজার ও টাকার হিসাব স্বয়ংক্রিয়ভাবে সমন্বয় করা হয়েছে।",
    });
  } catch (error: any) {
    console.error("Invoice DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "চালান মুছে ফেলতে ব্যর্থ হয়েছে" },
      { status: 500 }
    );
  }
}
