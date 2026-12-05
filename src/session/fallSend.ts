/** R-2: fall_ok ("false alarm") only goes out if fall_possible actually reached the family; waits for one still in flight. */
export async function sendFallOk(
  possibleDelivered: Promise<boolean>,
  send: () => Promise<boolean>,
): Promise<{ possibleDelivered: boolean; delivered: boolean }> {
  const reached = await possibleDelivered;
  return { possibleDelivered: reached, delivered: reached ? await send() : false };
}
