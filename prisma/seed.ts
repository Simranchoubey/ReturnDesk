import {
  Prisma,
  PrismaClient,
  RequestStatus,
  ResolutionType,
  ReturnReason,
} from "@prisma/client";

const prisma = new PrismaClient();

interface SeedNoteDef {
  content: string;
  minutesAfterCreate: number;
}

interface SeedRequestDef {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  reason: ReturnReason;
  status: RequestStatus;
  resolution?: ResolutionType;
  refundAmount?: string;
  hoursAgo: number;
  notes?: SeedNoteDef[];
}

export const SEED_REQUESTS: SeedRequestDef[] = [
  // OPEN (7 requests)
  {
    customerName: "Maya Lin",
    customerEmail: "maya.lin@example.com",
    customerPhone: "+1-415-555-0112",
    orderId: "ORD-8801",
    itemId: "SKU-KTL-01",
    itemName: "Matte Ceramic Pour-Over Kettle",
    quantity: 1,
    reason: "DAMAGED",
    status: "OPEN",
    hoursAgo: 2,
    notes: [
      {
        content: "Customer reported hairline crack near the spout on arrival.",
        minutesAfterCreate: 15,
      },
    ],
  },
  {
    customerName: "Liam O'Connor",
    customerEmail: "liam.oconnor@example.com",
    customerPhone: "+1-312-555-0184",
    orderId: "ORD-8802",
    itemId: "SKU-CHR-04",
    itemName: "Linen Desk Chair Cushion",
    quantity: 2,
    reason: "SIZE_ISSUE",
    status: "OPEN",
    hoursAgo: 5,
  },
  {
    customerName: "Priya Nair",
    customerEmail: "priya.nair@example.com",
    customerPhone: "+1-206-555-0149",
    orderId: "ORD-8803",
    itemId: "SKU-LMP-09",
    itemName: "Brass Task Desk Lamp",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "OPEN",
    hoursAgo: 9,
    notes: [
      {
        content: "Received brushed nickel finish instead of antique brass.",
        minutesAfterCreate: 20,
      },
    ],
  },
  {
    customerName: "Noah Takahashi",
    customerEmail: "noah.t@example.com",
    customerPhone: "+1-646-555-0177",
    orderId: "ORD-8804",
    itemId: "SKU-MAT-02",
    itemName: "Wool Felt Desk Mat (Large)",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "OPEN",
    hoursAgo: 14,
  },
  {
    customerName: "Sofia Alvarez",
    customerEmail: "sofia.alvarez@example.com",
    customerPhone: "+1-512-555-0133",
    orderId: "ORD-8805",
    itemId: "SKU-MUG-11",
    itemName: "Double-Wall Insulated Tumbler",
    quantity: 3,
    reason: "NOT_AS_DESCRIBED",
    status: "OPEN",
    hoursAgo: 18,
  },
  {
    customerName: "Ethan Brooks",
    customerEmail: "ethan.brooks@example.com",
    customerPhone: "+1-617-555-0162",
    orderId: "ORD-8806",
    itemId: "SKU-ORG-07",
    itemName: "Bamboo Cable Organizer Tray",
    quantity: 1,
    reason: "DAMAGED",
    status: "OPEN",
    hoursAgo: 22,
  },
  {
    customerName: "Hannah Kim",
    customerEmail: "hannah.kim@example.com",
    customerPhone: "+1-408-555-0195",
    orderId: "ORD-8807",
    itemId: "SKU-STD-03",
    itemName: "Aluminum Laptop Riser",
    quantity: 1,
    reason: "SIZE_ISSUE",
    status: "OPEN",
    hoursAgo: 26,
  },

  // IN_REVIEW (7 requests)
  {
    customerName: "Daniel Carter",
    customerEmail: "daniel.carter@example.com",
    customerPhone: "+1-303-555-0128",
    orderId: "ORD-8710",
    itemId: "SKU-KBD-05",
    itemName: "Compact Mechanical Keyboard",
    quantity: 1,
    reason: "NOT_AS_DESCRIBED",
    status: "IN_REVIEW",
    hoursAgo: 30,
    notes: [
      {
        content: "Customer states keycaps are linear rather than tactile.",
        minutesAfterCreate: 25,
      },
      {
        content: "Requested batch serial photo from warehouse fulfillment team.",
        minutesAfterCreate: 90,
      },
    ],
  },
  {
    customerName: "Chloe Bennett",
    customerEmail: "chloe.bennett@example.com",
    customerPhone: "+1-404-555-0141",
    orderId: "ORD-8711",
    itemId: "SKU-BAG-12",
    itemName: "Canvas Commuter Tote",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "IN_REVIEW",
    hoursAgo: 36,
    notes: [
      {
        content: "Packing slip shows Tote Charcoal, box contained Olive Sling.",
        minutesAfterCreate: 40,
      },
    ],
  },
  {
    customerName: "Arjun Patel",
    customerEmail: "arjun.patel@example.com",
    customerPhone: "+1-732-555-0155",
    orderId: "ORD-8712",
    itemId: "SKU-BOT-08",
    itemName: "Stainless Water Carafe",
    quantity: 2,
    reason: "DAMAGED",
    status: "IN_REVIEW",
    hoursAgo: 40,
    notes: [
      {
        content: "Photos verified: outer carton crushed during transit.",
        minutesAfterCreate: 30,
      },
    ],
  },
  {
    customerName: "Grace Foster",
    customerEmail: "grace.foster@example.com",
    customerPhone: "+1-503-555-0118",
    orderId: "ORD-8713",
    itemId: "SKU-BLN-06",
    itemName: "Merino Throw Blanket",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "IN_REVIEW",
    hoursAgo: 44,
  },
  {
    customerName: "Mateo Silva",
    customerEmail: "mateo.silva@example.com",
    customerPhone: "+1-305-555-0189",
    orderId: "ORD-8714",
    itemId: "SKU-SHU-14",
    itemName: "Indoor Knit House Slippers (M)",
    quantity: 1,
    reason: "SIZE_ISSUE",
    status: "IN_REVIEW",
    hoursAgo: 48,
    notes: [
      {
        content: "Checking stock availability for size L exchange.",
        minutesAfterCreate: 50,
      },
    ],
  },
  {
    customerName: "Nora Lindqvist",
    customerEmail: "nora.lindqvist@example.com",
    customerPhone: "+1-612-555-0107",
    orderId: "ORD-8715",
    itemId: "SKU-CLK-02",
    itemName: "Minimalist Wall Clock",
    quantity: 1,
    reason: "NOT_AS_DESCRIBED",
    status: "IN_REVIEW",
    hoursAgo: 52,
  },
  {
    customerName: "Samuel Wright",
    customerEmail: "samuel.wright@example.com",
    customerPhone: "+1-713-555-0166",
    orderId: "ORD-8716",
    itemId: "SKU-SHF-10",
    itemName: "Oak Monitor Shelf",
    quantity: 1,
    reason: "DAMAGED",
    status: "IN_REVIEW",
    hoursAgo: 56,
  },

  // APPROVED (6 requests)
  {
    customerName: "Olivia Reynolds",
    customerEmail: "olivia.reynolds@example.com",
    customerPhone: "+1-212-555-0121",
    orderId: "ORD-8601",
    itemId: "SKU-KTL-01",
    itemName: "Matte Ceramic Pour-Over Kettle",
    quantity: 1,
    reason: "DAMAGED",
    status: "APPROVED",
    resolution: "REFUND",
    refundAmount: "78.50",
    hoursAgo: 62,
    notes: [
      {
        content: "Damage confirmed via customer photos.",
        minutesAfterCreate: 30,
      },
      {
        content: "Approved full refund of $78.50; awaiting finance batch.",
        minutesAfterCreate: 120,
      },
    ],
  },
  {
    customerName: "Lucas Fernandez",
    customerEmail: "lucas.fernandez@example.com",
    customerPhone: "+1-415-555-0190",
    orderId: "ORD-8602",
    itemId: "SKU-SHU-14",
    itemName: "Indoor Knit House Slippers (M)",
    quantity: 1,
    reason: "SIZE_ISSUE",
    status: "APPROVED",
    resolution: "REPLACEMENT",
    hoursAgo: 68,
    notes: [
      {
        content: "Approved size L replacement shipment.",
        minutesAfterCreate: 75,
      },
    ],
  },
  {
    customerName: "Amelia Hughes",
    customerEmail: "amelia.hughes@example.com",
    customerPhone: "+1-650-555-0144",
    orderId: "ORD-8603",
    itemId: "SKU-MAT-02",
    itemName: "Wool Felt Desk Mat (Large)",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "APPROVED",
    resolution: "STORE_CREDIT",
    hoursAgo: 72,
    notes: [
      {
        content: "Item unopened in original sleeve; store credit approved.",
        minutesAfterCreate: 60,
      },
    ],
  },
  {
    customerName: "Benjamin Ross",
    customerEmail: "benjamin.ross@example.com",
    customerPhone: "+1-310-555-0172",
    orderId: "ORD-8604",
    itemId: "SKU-LMP-09",
    itemName: "Brass Task Desk Lamp",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "APPROVED",
    resolution: "REPLACEMENT",
    hoursAgo: 78,
  },
  {
    customerName: "Zara Ali",
    customerEmail: "zara.ali@example.com",
    customerPhone: "+1-703-555-0138",
    orderId: "ORD-8605",
    itemId: "SKU-MUG-11",
    itemName: "Double-Wall Insulated Tumbler",
    quantity: 2,
    reason: "NOT_AS_DESCRIBED",
    status: "APPROVED",
    resolution: "REFUND",
    refundAmount: "54.00",
    hoursAgo: 84,
  },
  {
    customerName: "Henry Cooper",
    customerEmail: "henry.cooper@example.com",
    customerPhone: "+1-480-555-0151",
    orderId: "ORD-8606",
    itemId: "SKU-ORG-07",
    itemName: "Bamboo Cable Organizer Tray",
    quantity: 1,
    reason: "DAMAGED",
    status: "APPROVED",
    resolution: "REFUND",
    refundAmount: "32.00",
    hoursAgo: 90,
  },

  // REJECTED (7 requests)
  {
    customerName: "Victoria Chen",
    customerEmail: "victoria.chen@example.com",
    customerPhone: "+1-415-555-0168",
    orderId: "ORD-8501",
    itemId: "SKU-BLN-06",
    itemName: "Merino Throw Blanket",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "REJECTED",
    hoursAgo: 100,
    notes: [
      {
        content: "Order delivered 64 days ago; outside 30-day return window.",
        minutesAfterCreate: 45,
      },
      {
        content: "Rejected and shared policy summary with customer.",
        minutesAfterCreate: 110,
      },
    ],
  },
  {
    customerName: "Owen Murphy",
    customerEmail: "owen.murphy@example.com",
    customerPhone: "+1-617-555-0124",
    orderId: "ORD-8502",
    itemId: "SKU-KBD-05",
    itemName: "Compact Mechanical Keyboard",
    quantity: 1,
    reason: "DAMAGED",
    status: "REJECTED",
    hoursAgo: 110,
    notes: [
      {
        content: "Inspection showed liquid spill damage post-delivery.",
        minutesAfterCreate: 80,
      },
    ],
  },
  {
    customerName: "Ella Richardson",
    customerEmail: "ella.richardson@example.com",
    customerPhone: "+1-512-555-0192",
    orderId: "ORD-8503",
    itemId: "SKU-BOT-08",
    itemName: "Stainless Water Carafe",
    quantity: 1,
    reason: "NOT_AS_DESCRIBED",
    status: "REJECTED",
    hoursAgo: 120,
  },
  {
    customerName: "Gabriel Morales",
    customerEmail: "gabriel.morales@example.com",
    customerPhone: "+1-214-555-0136",
    orderId: "ORD-8504",
    itemId: "SKU-CHR-04",
    itemName: "Linen Desk Chair Cushion",
    quantity: 1,
    reason: "SIZE_ISSUE",
    status: "REJECTED",
    hoursAgo: 130,
  },
  {
    customerName: "Isabella Rossi",
    customerEmail: "isabella.rossi@example.com",
    customerPhone: "+1-312-555-0147",
    orderId: "ORD-8505",
    itemId: "SKU-CLK-02",
    itemName: "Minimalist Wall Clock",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "REJECTED",
    hoursAgo: 140,
    notes: [
      {
        content: "Warehouse weight & photo scan matched original order SKU.",
        minutesAfterCreate: 65,
      },
    ],
  },
  {
    customerName: "Caleb Simmons",
    customerEmail: "caleb.simmons@example.com",
    customerPhone: "+1-206-555-0181",
    orderId: "ORD-8506",
    itemId: "SKU-STD-03",
    itemName: "Aluminum Laptop Riser",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "REJECTED",
    hoursAgo: 150,
  },
  {
    customerName: "Elena Rostova",
    customerEmail: "elena.rostova@example.com",
    customerPhone: "+1-415-555-0199",
    orderId: "ORD-8507",
    itemId: "SKU-BAG-12",
    itemName: "Canvas Commuter Tote",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "REJECTED",
    hoursAgo: 155,
    notes: [
      {
        content: "Warehouse dispatch barcode verified against shipment logs; customer ordered SKU-BAG-12 and received SKU-BAG-12.",
        minutesAfterCreate: 50,
      },
    ],
  },

  // COMPLETED (6 requests)
  {
    customerName: "Natalie Grant",
    customerEmail: "natalie.grant@example.com",
    customerPhone: "+1-404-555-0174",
    orderId: "ORD-8401",
    itemId: "SKU-SHF-10",
    itemName: "Oak Monitor Shelf",
    quantity: 1,
    reason: "DAMAGED",
    status: "COMPLETED",
    resolution: "REFUND",
    refundAmount: "119.00",
    hoursAgo: 168,
    notes: [
      {
        content: "Corner dent documented on unboxing photo.",
        minutesAfterCreate: 25,
      },
      {
        content: "Refund of $119.00 processed to original Visa card.",
        minutesAfterCreate: 240,
      },
    ],
  },
  {
    customerName: "Sebastian Price",
    customerEmail: "sebastian.price@example.com",
    customerPhone: "+1-646-555-0115",
    orderId: "ORD-8402",
    itemId: "SKU-LMP-09",
    itemName: "Brass Task Desk Lamp",
    quantity: 1,
    reason: "WRONG_ITEM",
    status: "COMPLETED",
    resolution: "REPLACEMENT",
    hoursAgo: 180,
    notes: [
      {
        content: "Correct brass lamp delivered and signed by recipient.",
        minutesAfterCreate: 320,
      },
    ],
  },
  {
    customerName: "Layla Hassan",
    customerEmail: "layla.hassan@example.com",
    customerPhone: "+1-732-555-0199",
    orderId: "ORD-8403",
    itemId: "SKU-SHU-14",
    itemName: "Indoor Knit House Slippers (S)",
    quantity: 2,
    reason: "SIZE_ISSUE",
    status: "COMPLETED",
    resolution: "STORE_CREDIT",
    hoursAgo: 196,
    notes: [
      {
        content: "Issued $68 store credit voucher code to customer email.",
        minutesAfterCreate: 180,
      },
    ],
  },
  {
    customerName: "Julian Reed",
    customerEmail: "julian.reed@example.com",
    customerPhone: "+1-503-555-0131",
    orderId: "ORD-8404",
    itemId: "SKU-MUG-11",
    itemName: "Double-Wall Insulated Tumbler",
    quantity: 1,
    reason: "NOT_AS_DESCRIBED",
    status: "COMPLETED",
    resolution: "REFUND",
    refundAmount: "27.50",
    hoursAgo: 210,
  },
  {
    customerName: "Claire Donovan",
    customerEmail: "claire.donovan@example.com",
    customerPhone: "+1-303-555-0160",
    orderId: "ORD-8405",
    itemId: "SKU-MAT-02",
    itemName: "Wool Felt Desk Mat (Large)",
    quantity: 1,
    reason: "CHANGED_MIND",
    status: "COMPLETED",
    resolution: "STORE_CREDIT",
    hoursAgo: 224,
  },
  {
    customerName: "Isaac Romero",
    customerEmail: "isaac.romero@example.com",
    customerPhone: "+1-305-555-0148",
    orderId: "ORD-8406",
    itemId: "SKU-KTL-01",
    itemName: "Matte Ceramic Pour-Over Kettle",
    quantity: 1,
    reason: "DAMAGED",
    status: "COMPLETED",
    resolution: "REFUND",
    refundAmount: "78.50",
    hoursAgo: 240,
    notes: [
      {
        content: "Replacement out of stock; customer opted for full refund.",
        minutesAfterCreate: 95,
      },
      {
        content: "Refund settled and ticket closed.",
        minutesAfterCreate: 360,
      },
    ],
  },
];

/**
 * Positively verifies whether an existing database request belongs to the seed dataset.
 * Requires an exact match on orderId, itemId, itemName, customerName, and customerEmail.
 * Real customer records that happen to share an orderId/itemId will NOT match and are protected.
 */
export function isSeedOwnedRecord(
  existing: {
    customerEmail: string;
    customerName: string;
    orderId: string;
    itemId: string;
    itemName: string;
  },
  seedItem: SeedRequestDef
): boolean {
  return (
    existing.orderId === seedItem.orderId &&
    existing.itemId === seedItem.itemId &&
    existing.customerEmail.trim().toLowerCase() ===
      seedItem.customerEmail.trim().toLowerCase() &&
    existing.customerName.trim().toLowerCase() ===
      seedItem.customerName.trim().toLowerCase() &&
    existing.itemName.trim() === seedItem.itemName.trim()
  );
}

/**
 * Ensures the PostgreSQL sequence 'return_request_ref_seq' is at least
 * equal to the highest existing numeric reference in the table.
 * Uses safe numeric comparison in PostgreSQL (casting extracted digits to bigint)
 * rather than lexicographical string comparison.
 */
async function syncSequenceWithExistingRecords(
  tx: Prisma.TransactionClient
): Promise<number> {
  const maxRows = await tx.$queryRaw<
    Array<{ max_ref: bigint | number | null }>
  >`
    SELECT COALESCE(
      MAX(
        CAST(
          SUBSTRING(reference FROM '^RD-([0-9]+)$') AS bigint
        )
      ),
      0
    )::bigint AS max_ref
    FROM "return_requests"
    WHERE reference ~ '^RD-[0-9]+$'
  `;

  const maxNum = Number(maxRows[0]?.max_ref ?? 0);

  const seqRows = await tx.$queryRaw<
    Array<{ last_value: bigint; is_called: boolean }>
  >`
    SELECT last_value, is_called FROM "return_request_ref_seq"
  `;
  const lastValue = Number(seqRows[0]?.last_value ?? 1);
  const isCalled = seqRows[0]?.is_called ?? false;

  if (maxNum > 0 && (lastValue < maxNum || (!isCalled && lastValue <= maxNum))) {
    await tx.$executeRawUnsafe(
      `SELECT setval('return_request_ref_seq', ${maxNum}, true);`
    );
    return maxNum;
  }

  return lastValue;
}

/**
 * Safely generates the next reference number using the sequence,
 * checking for collision against existing records before returning.
 */
async function generateSafeReference(
  tx: Prisma.TransactionClient
): Promise<string> {
  while (true) {
    const rows = await tx.$queryRaw<Array<{ seq: bigint }>>`
      SELECT nextval('return_request_ref_seq')::bigint AS seq
    `;
    const seq = Number(rows[0]?.seq ?? 1);
    const reference = `RD-${String(seq).padStart(5, "0")}`;

    const existing = await tx.returnRequest.findUnique({
      where: { reference },
      select: { id: true },
    });

    if (!existing) {
      return reference;
    }
  }
}

async function main() {
  const now = Date.now();

  let requestsCreated = 0;
  let requestsSkipped = 0;
  let notesCreated = 0;
  let notesSkipped = 0;

  await prisma.$transaction(
    async (tx) => {
      // Synchronize sequence with existing records prior to inserting any new items
      await syncSequenceWithExistingRecords(tx);

      for (const item of SEED_REQUESTS) {
        const createdAt = new Date(now - item.hoursAgo * 60 * 60 * 1000);
        const updatedAt = new Date(
          createdAt.getTime() + (item.status === "OPEN" ? 0 : 45 * 60 * 1000)
        );

        // Check if a request already exists for this sample orderId & itemId
        const existingRequest = await tx.returnRequest.findFirst({
          where: {
            orderId: item.orderId,
            itemId: item.itemId,
          },
          select: {
            id: true,
            reference: true,
            customerEmail: true,
            customerName: true,
            orderId: true,
            itemId: true,
            itemName: true,
            status: true,
            createdAt: true,
          },
        });

        if (existingRequest) {
          // Check if this existing record is positively identified as a seed-owned record
          const isSeedOwned = isSeedOwnedRecord(existingRequest, item);
          requestsSkipped++;

          if (!isSeedOwned) {
            // Guard real customer records: never attach seed notes to non-seed records
            console.warn(
              `[SEED GUARD] Skipped seed request ${item.orderId}/${item.itemId}: matched existing non-seed record (${existingRequest.reference}). Preserved customer data and omitted seed notes.`
            );
            if (item.notes && item.notes.length > 0) {
              notesSkipped += item.notes.length;
            }
            continue;
          }

          // Positively identified seed-owned record: idempotently ensure sample notes exist
          if (item.notes && item.notes.length > 0) {
            for (const noteDef of item.notes) {
              const existingNote = await tx.note.findFirst({
                where: {
                  requestId: existingRequest.id,
                  content: noteDef.content,
                },
                select: {
                  id: true,
                },
              });

              if (existingNote) {
                notesSkipped++;
              } else {
                await tx.note.create({
                  data: {
                    requestId: existingRequest.id,
                    content: noteDef.content,
                    createdAt: new Date(
                      existingRequest.createdAt.getTime() +
                        noteDef.minutesAfterCreate * 60 * 1000
                    ),
                  },
                });
                notesCreated++;
              }
            }
          }
        } else {
          // Allocate reference safely from PostgreSQL sequence
          const reference = await generateSafeReference(tx);

          const created = await tx.returnRequest.create({
            data: {
              reference,
              customerName: item.customerName,
              customerEmail: item.customerEmail,
              customerPhone: item.customerPhone,
              orderId: item.orderId,
              itemId: item.itemId,
              itemName: item.itemName,
              quantity: item.quantity,
              reason: item.reason,
              status: item.status,
              resolution: item.resolution ?? null,
              refundAmount: item.refundAmount
                ? new Prisma.Decimal(item.refundAmount)
                : null,
              createdAt,
              updatedAt,
            },
            select: {
              id: true,
            },
          });

          requestsCreated++;

          // Attach seed notes to the newly created seed request
          if (item.notes && item.notes.length > 0) {
            for (const noteDef of item.notes) {
              await tx.note.create({
                data: {
                  requestId: created.id,
                  content: noteDef.content,
                  createdAt: new Date(
                    createdAt.getTime() +
                      noteDef.minutesAfterCreate * 60 * 1000
                  ),
                },
              });
              notesCreated++;
            }
          }
        }
      }

      // Ensure sequence is aligned after seeding completes
      await syncSequenceWithExistingRecords(tx);
    },
    {
      maxWait: 15000,
      timeout: 60000,
    }
  );


  console.log("--------------------------------------------------");
  console.log("ReturnDesk Idempotent Seed Completed");
  console.log("--------------------------------------------------");
  console.log(`Total sample requests defined:  ${SEED_REQUESTS.length}`);
  console.log(`Return requests created:        ${requestsCreated}`);
  console.log(`Return requests skipped:        ${requestsSkipped}`);
  console.log(`Internal notes created:         ${notesCreated}`);
  console.log(`Internal notes skipped:         ${notesSkipped}`);
  console.log("--------------------------------------------------");
}

export { main as seedDatabase };

const isDirectExecution =
  process.argv[1]?.endsWith("seed.ts") ||
  process.argv[1]?.endsWith("seed.js") ||
  process.env.npm_lifecycle_event === "db:seed";

if (isDirectExecution) {
  main()
    .catch((error) => {
      console.error("ReturnDesk seed script failed:", error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

