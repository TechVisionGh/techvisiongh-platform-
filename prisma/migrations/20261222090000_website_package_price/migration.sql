-- Match the corporate website starting price to the Starter package used by the instant estimate.
-- Only changes the value if it is still the old GHS 2,000, so a price set later in Admin is kept.
UPDATE `Service` SET `priceFrom` = 1500
  WHERE `slug` = 'corporate-website-development' AND `priceFrom` = 2000 AND `priceCurrency` = 'GHS';
UPDATE `Service` SET `priceNote` = 'Starter package, Growth GHS 3,500, Premium from GHS 7,000'
  WHERE `slug` = 'corporate-website-development' AND `priceFrom` = 1500 AND `priceNote` = '';
