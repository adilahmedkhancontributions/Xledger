// Snapshot the components and update the payable balance in the same batch as the edit.
export function rebalance(eventId: string) {
  return [
    { sql: `WITH ranked AS MATERIALIZED (
        SELECT p.id, COALESCE(c.base,p.share) AS custom_base,
          ROW_NUMBER() OVER (ORDER BY p.rowid) - 1 AS idx, COUNT(*) OVER () AS n,
          u.role AS role,
          SUM(u.role <> 'staff') OVER (ORDER BY p.rowid) - 1 AS payer_idx,
          SUM(u.role <> 'staff') OVER () AS payers,
          e.split_mode, e.total_amount, COALESCE(x.tax,0) AS tax,
          COALESCE(x.delivery,0) AS delivery, COALESCE(x.extra,0) AS extra
        FROM event_participants p JOIN events e ON e.id=p.event_id
        JOIN users u ON u.id=p.user_id
        LEFT JOIN participant_charges c ON c.participant_id=p.id
        LEFT JOIN event_charges x ON x.event_id=e.id WHERE e.id=?
      ), amounts AS (
        SELECT *, total_amount-tax-delivery-extra AS base_total FROM ranked
      ), portions AS (
        SELECT *, CASE WHEN role='staff' THEN 0 ELSE tax/payers + (payer_idx < tax%payers) END AS tax_share,
          CASE WHEN role='staff' THEN 0 ELSE (tax+delivery)/payers + (payer_idx < (tax+delivery)%payers) END AS through_delivery,
          CASE WHEN role='staff' THEN 0 ELSE (tax+delivery+extra)/payers + (payer_idx < (tax+delivery+extra)%payers) END AS through_extra
        FROM amounts
      )
      INSERT OR REPLACE INTO participant_charges(participant_id,base,tax,delivery,extra)
      SELECT id, CASE WHEN split_mode='equal' THEN base_total/n + (idx < base_total%n) ELSE custom_base END,
        tax_share, through_delivery-tax_share, through_extra-through_delivery
      FROM portions`, args: [eventId] },
    { sql: `UPDATE event_participants AS p SET share=(
        SELECT base+tax+delivery+extra FROM participant_charges WHERE participant_id=p.id
      ) WHERE event_id=?`, args: [eventId] },
    { sql: `UPDATE events SET total_amount=COALESCE((SELECT SUM(share) FROM event_participants WHERE event_id=?),0)
      WHERE id=? AND split_mode='custom'`, args: [eventId,eventId] },
  ];
}
