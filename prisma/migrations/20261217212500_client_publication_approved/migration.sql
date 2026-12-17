-- Publication approval confirmed by the owners of Go Drops Logistics, Prime Farms and
-- Natural Brains Academy (confirmed by the founder on 17 December 2026).
UPDATE `Project`
SET `clientApproved` = true,
    `published` = true,
    `needsReview` = 'Client approved publication (confirmed by the founder, 17 December 2026). Add approved screenshots when available.'
WHERE `slug` IN ('go-drops-logistics', 'prime-farms', 'natural-brains-academy');

INSERT INTO `AuditLog` (`id`, `userId`, `action`, `entity`, `entityId`, `detail`, `createdAt`)
VALUES ('mig-client-approval-20261217', NULL, 'content.client_approval', 'project', '', 'Go Drops Logistics, Prime Farms, Natural Brains Academy approved for publication by their owners', NOW(3));
