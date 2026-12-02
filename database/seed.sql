-- ==============================================================================
-- BORDER — Initial Core Seed Data (Roles, Permissions, Visa Categories, Packages, CMS, Settings)
-- Note: Countries (197) are seeded via scripts/seed.ts from lib/data/countries-197.ts
-- Note: Initial Super Admin is created securely via scripts/create-admin.ts using env vars
-- ==============================================================================

USE border;

-- 1. ROLES
INSERT IGNORE INTO roles (slug, name, description, is_system, is_active) VALUES
('super_admin', 'Super Admin', 'Full unrestricted access across all platform modules and settings', 1, 1),
('admin', 'Admin', 'Platform operations administrator', 1, 1),
('verification_officer', 'Verification Officer', 'Reviews agent KYC, licenses, customer passports, and documents', 1, 1),
('finance_manager', 'Finance Manager', 'Manages payments, invoices, refunds, commissions, and settlements', 1, 1),
('support_staff', 'Support Staff', 'Handles customer/agent support tickets, leads, and appointments', 1, 1),
('content_manager', 'Content Manager', 'Manages Website CMS, blogs, FAQs, banners, and SEO pages', 1, 1),
('agent', 'Agent', 'Verified immigration consultant / consultancy partner', 1, 1),
('customer', 'Customer', 'Applicant seeking international visa and immigration services', 1, 1);

-- 2. PERMISSIONS
INSERT IGNORE INTO permissions (code, module, name, description) VALUES
('dashboard.view', 'dashboard', 'View Admin Dashboard', 'Access admin analytics and KPI summary'),
('customers.read', 'customers', 'View Customers', 'View customer records and profiles'),
('customers.manage', 'customers', 'Manage Customers', 'Create, update, suspend, or process deletion requests'),
('agents.read', 'agents', 'View Agents', 'View registered and verified agents'),
('agents.manage', 'agents', 'Manage Agents', 'Approve, reject, suspend, or feature agents'),
('kyc.review', 'kyc', 'Review Agent KYC', 'Review and verify agent KYC and consultant licenses'),
('passports.read', 'passports', 'View Passports', 'Access encrypted passport records and signed images'),
('passports.verify', 'passports', 'Verify Passports', 'Record passport review and official verification results'),
('documents.read', 'documents', 'View Documents', 'Access authorized uploaded documents'),
('documents.review', 'documents', 'Review Documents', 'Approve or reject customer/agent documents'),
('countries.manage', 'countries', 'Manage Countries', 'Add, edit, activate, reorder, and verify 197 countries'),
('visas.manage', 'visas', 'Manage Visa Services', 'Manage visa categories, services, and country fee verification'),
('applications.read', 'applications', 'View Applications', 'View visa applications and status history'),
('applications.manage', 'applications', 'Manage Applications', 'Assign agents, update status, and record authority decisions'),
('leads.read', 'leads', 'View Leads', 'View incoming CRM leads'),
('leads.manage', 'leads', 'Manage Leads', 'Assign, follow up, and export authorized leads'),
('packages.manage', 'packages', 'Manage Subscription Packages', 'Configure agent yearly packages and pricing'),
('subscriptions.manage', 'subscriptions', 'Manage Agent Subscriptions', 'Monitor and manage agent subscriptions'),
('payments.read', 'payments', 'View Payments', 'View payments, invoices, and financial ledger'),
('payments.manage', 'payments', 'Manage Payments & Refunds', 'Process refunds, reconcile payments, configure commissions'),
('settlements.manage', 'settlements', 'Manage Settlements', 'Approve and record agent payouts'),
('appointments.manage', 'appointments', 'Manage Appointments', 'Manage consultation bookings'),
('conversations.moderate', 'conversations', 'Moderate Conversations', 'Access flagged conversations with audit logging'),
('cms.manage', 'cms', 'Manage Website CMS', 'Edit pages, homepage sections, menus, banners, blogs, FAQs'),
('seo.manage', 'seo', 'Manage SEO', 'Edit SEO metadata, canonicals, and structured data'),
('reports.view', 'reports', 'View & Export Reports', 'Generate CSV, Excel, and PDF business reports'),
('staff.manage', 'staff', 'Manage Staff & Roles', 'Create staff accounts and assign roles/permissions'),
('audit.view', 'audit', 'View Audit Logs', 'Inspect security and compliance audit logs'),
('settings.manage', 'settings', 'Manage System Settings', 'Configure platform settings and integrations'),
('support.manage', 'support', 'Manage Support Tickets', 'Respond to and resolve support tickets'),
('notifications.manage', 'notifications', 'Manage Notifications', 'Edit templates and monitor notification delivery');

-- Grant all permissions to super_admin
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.slug = 'super_admin';

-- Grant operational permissions to admin (everything except staff.manage if desired, or full ops)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.slug = 'admin' AND p.code <> 'staff.manage';

-- Verification Officer
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
ON p.code IN ('dashboard.view', 'agents.read', 'kyc.review', 'passports.read', 'passports.verify', 'documents.read', 'documents.review', 'applications.read')
WHERE r.slug = 'verification_officer';

-- Finance Manager
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
ON p.code IN ('dashboard.view', 'payments.read', 'payments.manage', 'settlements.manage', 'packages.manage', 'subscriptions.manage', 'reports.view')
WHERE r.slug = 'finance_manager';

-- Support Staff
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
ON p.code IN ('dashboard.view', 'customers.read', 'agents.read', 'applications.read', 'leads.read', 'leads.manage', 'appointments.manage', 'support.manage', 'conversations.moderate')
WHERE r.slug = 'support_staff';

-- Content Manager
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
ON p.code IN ('dashboard.view', 'countries.manage', 'visas.manage', 'cms.manage', 'seo.manage')
WHERE r.slug = 'content_manager';

-- 3. COUNTRY REGIONS
INSERT IGNORE INTO country_regions (slug, name, display_order, is_active) VALUES
('north-america', 'North America', 1, 1),
('europe', 'Europe', 2, 1),
('asia', 'Asia', 3, 1),
('oceania', 'Oceania', 4, 1),
('south-america', 'South America', 5, 1),
('africa', 'Africa', 6, 1);

-- 4. DEFAULT 14 VISA CATEGORIES
INSERT IGNORE INTO visa_categories (slug, name, icon_name, short_description, display_order, is_active) VALUES
('tourist-visa', 'Tourist Visa', 'Plane', 'Short-term leisure, sightseeing, and international tourism travel.', 1, 1),
('student-visa', 'Student Visa', 'GraduationCap', 'Academic study permits for accredited universities and colleges abroad.', 2, 1),
('work-visa', 'Work Visa', 'Briefcase', 'Employer-sponsored and skilled employment authorization.', 3, 1),
('business-visa', 'Business Visa', 'Building2', 'Corporate meetings, trade conferences, and commercial expansion.', 4, 1),
('family-visa', 'Family Visa', 'Users', 'Spouse, partner, parent, and family reunification sponsorship.', 5, 1),
('dependent-visa', 'Dependent Visa', 'HeartHandshake', 'Accompanying spouse and minor child visas linked to primary holders.', 6, 1),
('transit-visa', 'Transit Visa', 'Route', 'Authorized short-stay airport or territorial transit passage.', 7, 1),
('medical-visa', 'Medical Visa', 'Stethoscope', 'International travel for specialized medical treatment and care.', 8, 1),
('visitor-visa', 'Visitor Visa', 'Globe', 'General family visits, events, and short non-employment stays.', 9, 1),
('investor-visa', 'Investor Visa', 'Landmark', 'Capital investment, entrepreneur, and golden residency pathways.', 10, 1),
('permanent-residency', 'Permanent Residency', 'ShieldCheck', 'Long-term resident status and settlement pathways.', 11, 1),
('skilled-migration', 'Skilled Migration', 'Award', 'Points-based independent skilled immigration programs.', 12, 1),
('employment-visa', 'Employment Visa', 'BadgeCheck', 'Long-term corporate transfers and direct employment contracts.', 13, 1),
('digital-nomad-visa', 'Digital Nomad Visa', 'Laptop', 'Remote work residence permits for location-independent professionals.', 14, 1);

-- 5. DEFAULT DOCUMENT TYPES
INSERT IGNORE INTO document_types (slug, name, description, allowed_mime_types, max_size_mb, is_active) VALUES
('passport', 'Valid Passport', 'Clear color scan of passport bio page and valid visa/stamp pages.', 'application/pdf,image/jpeg,image/png,image/webp', 10, 1),
('passport-photo', 'Passport-Size Photograph', 'Recent biometric-compliant color photograph on plain background.', 'image/jpeg,image/png,image/webp', 5, 1),
('identity-proof', 'National Identity Proof', 'Government-issued national ID, Aadhaar, driver license, or equivalent.', 'application/pdf,image/jpeg,image/png,image/webp', 10, 1),
('address-proof', 'Address Proof', 'Recent utility bill, bank statement, or government address document.', 'application/pdf,image/jpeg,image/png,image/webp', 10, 1),
('bank-statements', 'Bank Statements', 'Official 6-month stamped bank statements showing financial sufficiency.', 'application/pdf', 15, 1),
('employment-letter', 'Employment & Experience Letter', 'Official employer verification letter, pay slips, and employment contract.', 'application/pdf,image/jpeg,image/png', 10, 1),
('educational-certificates', 'Educational Certificates', 'Degree diplomas, transcripts, and academic credential assessments.', 'application/pdf,image/jpeg,image/png', 15, 1),
('invitation-letter', 'Invitation / Sponsorship Letter', 'Notarized host, university admission, or corporate invitation letter.', 'application/pdf,image/jpeg,image/png', 10, 1),
('travel-insurance', 'Travel & Health Insurance', 'Comprehensive international medical and travel coverage policy.', 'application/pdf', 10, 1),
('accommodation-details', 'Accommodation Details', 'Confirmed hotel booking, lease agreement, or host residence proof.', 'application/pdf,image/jpeg,image/png', 10, 1),
('financial-documents', 'Tax Returns & Financial Documents', 'ITR, sponsorship affidavits, and liquid asset certificates.', 'application/pdf', 15, 1),
('supporting-documents', 'Additional Supporting Documents', 'Cover letters, police clearance certificates, or medical exams.', 'application/pdf,image/jpeg,image/png', 15, 1);

-- 6. EXAMPLE YEARLY AGENT SUBSCRIPTION PACKAGES (Editable from Admin)
INSERT IGNORE INTO packages (slug, name, tagline, price, discount_percent, tax_percent, currency, duration_days, country_limit, lead_limit, application_limit, is_featured_listing, is_priority_listing, messaging_enabled, analytics_enabled, trial_days, grace_period_days, display_order, is_active) VALUES
('basic-yearly', 'Basic Package', 'Essential verified consultant listing for boutique practices', 4999.00, 0.00, 18.00, 'INR', 365, 5, 25, 25, 0, 0, 1, 0, 0, 7, 1, 1),
('professional-yearly', 'Professional Package', 'Expanded multi-country reach with featured marketplace placement', 9999.00, 0.00, 18.00, 'INR', 365, 20, 150, 150, 1, 0, 1, 1, 0, 10, 2, 1),
('premium-yearly', 'Premium Package', 'Enterprise priority placement with unlimited leads and full analytics', 19999.00, 0.00, 18.00, 'INR', 365, 0, 0, 0, 1, 1, 1, 1, 0, 14, 3, 1);

INSERT IGNORE INTO package_features (package_id, feature_key, feature_label, is_included, display_order)
SELECT id, 'profile_listing', 'Verified Agent Profile Listing', 1, 1 FROM packages WHERE slug = 'basic-yearly'
UNION ALL SELECT id, 'country_access', 'Up to 5 Permitted Countries', 1, 2 FROM packages WHERE slug = 'basic-yearly'
UNION ALL SELECT id, 'lead_cap', 'Up to 25 Customer Leads / Year', 1, 3 FROM packages WHERE slug = 'basic-yearly'
UNION ALL SELECT id, 'app_crm', 'Core Application Management CRM', 1, 4 FROM packages WHERE slug = 'basic-yearly'
UNION ALL SELECT id, 'country_access', 'Up to 20 Permitted Countries', 1, 1 FROM packages WHERE slug = 'professional-yearly'
UNION ALL SELECT id, 'lead_cap', 'Up to 150 Customer Leads / Year', 1, 2 FROM packages WHERE slug = 'professional-yearly'
UNION ALL SELECT id, 'featured', 'Featured Marketplace Badge', 1, 3 FROM packages WHERE slug = 'professional-yearly'
UNION ALL SELECT id, 'messaging', 'Encrypted Customer Messaging & Reports', 1, 4 FROM packages WHERE slug = 'professional-yearly'
UNION ALL SELECT id, 'country_access', 'All Permitted Countries (Unlimited)', 1, 1 FROM packages WHERE slug = 'premium-yearly'
UNION ALL SELECT id, 'lead_cap', 'Configurable Unlimited Customer Leads', 1, 2 FROM packages WHERE slug = 'premium-yearly'
UNION ALL SELECT id, 'priority', 'Top Priority Marketplace Placement', 1, 3 FROM packages WHERE slug = 'premium-yearly'
UNION ALL SELECT id, 'analytics', 'Advanced CRM, Revenue & Conversion Analytics', 1, 4 FROM packages WHERE slug = 'premium-yearly';

-- 7. DEFAULT GLOBAL COMMISSION RULE
INSERT IGNORE INTO commissions (id, name, scope, commission_type, commission_value, is_active)
VALUES (1, 'Default Platform Commission (15%)', 'global', 'percentage', 15.00, 1);

-- 8. NOTIFICATION TEMPLATES
INSERT IGNORE INTO notification_templates (event_key, name, email_subject, email_body, sms_body, in_app_title, in_app_body, is_active) VALUES
('customer_registered', 'Customer Registration', 'Welcome to Border Global Immigration', '<p>Hello {{name}}, your customer account ({{code}}) has been created.</p>', 'Welcome to Border! Your ID is {{code}}.', 'Welcome to Border', 'Your customer account {{code}} is active.', 1),
('otp_verification', 'OTP Verification', 'Your Border Verification Code', '<p>Your verification OTP is <strong>{{otp}}</strong>. It expires in 10 minutes.</p>', 'Border OTP: {{otp}} (valid 10 mins).', 'Verification Code Sent', 'Check your email/phone for your 6-digit OTP.', 1),
('agent_registered', 'Agent Registration', 'Partner Application Received — Border', '<p>Dear {{name}}, your consultancy profile {{code}} is registered. Complete KYC to proceed.</p>', 'Border Partner {{code}} registered. Please submit KYC.', 'Partner Registration Received', 'Complete KYC and license verification to unlock subscriptions.', 1),
('agent_kyc_status', 'Agent KYC Review', 'Agent Verification Status Updated', '<p>Your agent KYC status is now <strong>{{status}}</strong>. {{remarks}}</p>', 'Border KYC update: {{status}}.', 'KYC Status Updated', 'Your verification status changed to {{status}}.', 1),
('passport_reviewed', 'Passport Verification Update', 'Passport Review Update — Border', '<p>Your passport verification status has been updated to <strong>{{status}}</strong>. {{remarks}}</p>', 'Border Passport status: {{status}}.', 'Passport Status Updated', 'Status: {{status}}. {{remarks}}', 1),
('document_rejected', 'Document Review Update', 'Document Action Required', '<p>Your document "{{title}}" requires attention: {{reason}}</p>', 'Border Document "{{title}}" rejected: {{reason}}', 'Document Resubmission Required', '{{title}}: {{reason}}', 1),
('lead_assigned', 'New Lead Assigned', 'New Immigration Lead Assigned ({{code}})', '<p>You have been assigned lead {{code}} for {{country}}.</p>', 'New Border Lead {{code}} assigned.', 'New Lead Assigned', 'Lead {{code}} has been assigned to your pipeline.', 1),
('application_created', 'New Visa Application', 'Application {{code}} Created', '<p>Visa application {{code}} has been created for {{country}}.</p>', 'Border Application {{code}} created.', 'Application Created', 'Application {{code}} is now tracked in your dashboard.', 1),
('application_status_updated', 'Application Status Update', 'Application {{code}} — {{status}}', '<p>Application {{code}} moved to <strong>{{status}}</strong>. {{remarks}}</p>', 'Border App {{code}}: {{status}}.', 'Application Status Updated', 'Application {{code}} is now {{status}}.', 1),
('payment_confirmed', 'Payment Confirmation', 'Payment Receipt {{code}}', '<p>Payment of {{currency}} {{amount}} ({{code}}) has been verified.</p>', 'Border Payment {{code}} confirmed.', 'Payment Confirmed', 'Receipt {{code}} for {{currency}} {{amount}} verified.', 1),
('subscription_activated', 'Subscription Activated', 'Your Border Agent Subscription is Active', '<p>Your {{package}} subscription is active until {{expires_at}}.</p>', 'Border Subscription active until {{expires_at}}.', 'Subscription Active', 'Your {{package}} plan is active.', 1),
('subscription_expiring', 'Subscription Expiry Reminder', 'Renew Your Border Agent Subscription', '<p>Your subscription expires on {{expires_at}}. Renew to keep receiving leads.</p>', 'Border subscription expires {{expires_at}}.', 'Subscription Expiring Soon', 'Renew before {{expires_at}} to maintain marketplace visibility.', 1),
('appointment_booked', 'Consultation Booked', 'Consultation {{code}} Confirmed', '<p>Consultation {{code}} scheduled for {{start_time}}.</p>', 'Border Consultation {{code}} scheduled.', 'Consultation Scheduled', 'Appointment {{code}} booked for {{start_time}}.', 1),
('new_message', 'New Secure Message', 'New Message in Border Workspace', '<p>You received a new message from {{sender}}.</p>', 'New Border message from {{sender}}.', 'New Message', '{{sender}} sent you a message.', 1),
('support_ticket_updated', 'Support Ticket Updated', 'Support Ticket {{code}} Update', '<p>Your ticket {{code}} status is now {{status}}.</p>', 'Border Ticket {{code}}: {{status}}.', 'Support Ticket Updated', 'Ticket {{code}} updated to {{status}}.', 1);

-- 9. WEBSITE CMS PAGES & POLICIES
INSERT IGNORE INTO website_pages (slug, title, page_type, content_html, status, published_at) VALUES
('about', 'About Border Global Immigration', 'standard', '<h2>Executive Global Mobility & Verified Immigration Advisory</h2><p>Border connects international applicants, students, skilled professionals, and corporate investors with independently verified, licensed immigration consultants across 197 configurable country destinations.</p><p>Every consultant listed on our marketplace undergoes strict KYC, business registration, and regulatory license verification before activating their annual partner subscription. Every applicant benefits from encrypted private passport storage, transparent fee breakdowns, server-verified payments, and real-time case tracking.</p>', 'published', NOW()),
('privacy-policy', 'Privacy Policy', 'policy', '<h2>Privacy & Sensitive Document Handling</h2><p>Border processes personal identity, passport, and immigration records strictly for delivering requested consultancy and application services. Passport scans are stored in encrypted private storage and accessed exclusively via time-limited authorized URLs.</p><p>Admin moderation access to customer-agent conversations is strictly permission-controlled and recorded in immutable audit logs.</p>', 'published', NOW()),
('terms-and-conditions', 'Terms and Conditions', 'policy', '<h2>Platform Terms of Service</h2><p>Border operates as a verified immigration consultancy marketplace and case-management platform. Official visa issuance, timelines, and entry decisions rest exclusively with sovereign government immigration authorities. OCR and manual document reviews do not constitute government verification.</p>', 'published', NOW()),
('refund-policy', 'Refund and Cancellation Policy', 'policy', '<h2>Refund & Cancellation Governance</h2><p>Company service charges and agent consultancy fees are governed by transparent pre-payment disclosures. Refunds for eligible unstarted cases or duplicate transactions are processed through our finance team back to the original payment method.</p>', 'published', NOW()),
('disclaimer', 'Immigration & Legal Disclaimer', 'policy', '<h2>Important Regulatory Disclaimer</h2><p>Border does not issue visas and is not a government embassy. Government visa fees are disclosed for transparency and are only collected where explicitly authorized. Unverified country fee or timeline estimates remain unpublished until reviewed by our compliance team.</p>', 'published', NOW()),
('data-protection-policy', 'Data Protection & GDPR Policy', 'policy', '<h2>Data Protection, Consent & Erasure</h2><p>Customers maintain granular consent preferences for notifications and data processing and may submit a formal account deletion / anonymization request at any time from their dashboard.</p>', 'published', NOW());

-- 10. WEBSITE HOMEPAGE CMS SECTIONS
INSERT IGNORE INTO website_sections (page_slug, section_key, title, subtitle, content_json, display_order, is_visible, status) VALUES
('home', 'hero', 'Your Gateway to a World Without Borders', 'Discover global opportunities, connect with verified immigration experts and begin your international journey with confidence.', '{"primaryCtaLabel":"Explore Countries","primaryCtaHref":"/countries","secondaryCtaLabel":"Find an Agent","secondaryCtaHref":"/agents","applyCtaLabel":"Apply for Visa","applyCtaHref":"/apply","badgeText":"Enterprise Global Immigration & Verified Agent Platform"}', 1, 1, 'published'),
('home', 'how_it_works', 'How Border Works', 'A structured, transparent workflow from destination discovery to official immigration submission.', '{"steps":[{"step":"01","title":"Select Country & Visa","description":"Compare verified destination requirements, official links, and eligible visa pathways."},{"step":"02","title":"Choose a Licensed Agent","description":"Review verified credentials, languages, client ratings, and transparent consultancy fees."},{"step":"03","title":"Encrypted Document Vault","description":"Upload your passport and checklist documents to private encrypted storage with full status tracking."},{"step":"04","title":"Transparent Execution","description":"Complete server-verified payments, collaborate in secure chat, and track every milestone."}]}', 2, 1, 'published'),
('home', 'why_choose', 'Institutional Trust & Precision', 'Built for high-stakes global mobility with strict compliance and zero hidden fees.', '{"pillars":[{"title":"Verified Licensed Consultants","description":"Every listed agent passes KYC and regulatory license checks before receiving applications."},{"title":"Encrypted Private Vault","description":"Passport files never touch public folders and are delivered solely via signed temporary URLs."},{"title":"Transparent Fee Architecture","description":"See company service charges, agent consultancy fees, taxes, and official fee references upfront."},{"title":"End-to-End Audit Trail","description":"Every status change, document review, and financial ledger entry is permanently logged."}]}', 3, 1, 'published'),
('home', 'agent_partnership', 'Partner With Border Worldwide', 'Join a curated network of verified immigration consultancies and receive high-intent international applicants.', '{"ctaLabel":"Register as an Agent","ctaHref":"/register?role=agent","pricingLabel":"View Annual Packages","pricingHref":"/pricing"}', 4, 1, 'published');

-- 11. NAVIGATION MENUS
INSERT IGNORE INTO navigation_menus (id, location, label, href, display_order, is_visible) VALUES
(1, 'header', 'Home', '/', 1, 1),
(2, 'header', 'About Us', '/about', 2, 1),
(3, 'header', 'Countries', '/countries', 3, 1),
(4, 'header', 'Visa Services', '/visa-services', 4, 1),
(5, 'header', 'Find Agents', '/agents', 5, 1),
(6, 'header', 'Pricing', '/pricing', 6, 1),
(7, 'header', 'Blogs', '/blogs', 7, 1),
(8, 'header', 'Contact Us', '/contact', 8, 1),
(9, 'footer_quick', 'Explore 197 Countries', '/countries', 1, 1),
(10, 'footer_quick', 'Verified Agents', '/agents', 2, 1),
(11, 'footer_quick', 'Eligibility Check', '/eligibility', 3, 1),
(12, 'footer_quick', 'Track Application', '/track-application', 4, 1),
(13, 'footer_quick', 'Book Consultation', '/book-consultation', 5, 1),
(14, 'footer_quick', 'Immigration News', '/news', 6, 1),
(15, 'footer_legal', 'Privacy Policy', '/privacy-policy', 1, 1),
(16, 'footer_legal', 'Terms & Conditions', '/terms-and-conditions', 2, 1),
(17, 'footer_legal', 'Refund Policy', '/refund-policy', 3, 1),
(18, 'footer_legal', 'Disclaimer', '/disclaimer', 4, 1),
(19, 'footer_legal', 'Data Protection Policy', '/data-protection-policy', 5, 1);

-- 12. PUBLIC & SYSTEM SETTINGS
INSERT IGNORE INTO settings (setting_key, setting_group, setting_value, value_type, is_public) VALUES
('site_name', 'branding', 'BORDER', 'string', 1),
('site_tagline', 'branding', 'Global Immigration & Verified Visa Advisory', 'string', 1),
('logo_url', 'branding', '/images/border-logo.svg', 'string', 1),
('favicon_url', 'branding', '/icons/icon-192.svg', 'string', 1),
('primary_color', 'theme', '#071426', 'string', 1),
('secondary_color', 'theme', '#102B4E', 'string', 1),
('accent_color', 'theme', '#C9A86A', 'string', 1),
('contact_email', 'contact', 'concierge@borderimmigration.com', 'string', 1),
('contact_phone', 'contact', '+91 22 4000 9100', 'string', 1),
('contact_address', 'contact', 'Level 18, One Horizon Global Tower, Financial District', 'string', 1),
('social_linkedin', 'social', 'https://linkedin.com', 'string', 1),
('social_x', 'social', 'https://x.com', 'string', 1),
('social_instagram', 'social', 'https://instagram.com', 'string', 1),
('footer_intro', 'footer', 'Enterprise global immigration consultancy marketplace connecting international applicants with verified, licensed immigration specialists across 197 destinations.', 'string', 1),
('footer_copyright', 'footer', '© 2026 Border Global Immigration Platform. All rights reserved.', 'string', 1),
('company_service_charge_default', 'finance', '2499.00', 'number', 0),
('tax_rate_percent', 'finance', '18.00', 'number', 0),
('collect_government_fees', 'finance', 'false', 'boolean', 0);

-- 13. GLOBAL FAQS
INSERT IGNORE INTO faqs (id, scope, question, answer, display_order, is_active) VALUES
(1, 'global', 'How does Border verify immigration agents?', 'Every agent must submit government-issued identity proof, business registration records, and an active immigration consultant license with issuing authority details. Only after compliance review and active subscription activation does an agent receive verified status.', 1, 1),
(2, 'global', 'How are my passport and sensitive documents protected?', 'All passport images and supporting documents are encrypted and stored in private storage outside public web folders. Access is restricted to the owner, assigned verified agent, and authorized verification officers via short-lived signed URLs, with every access logged.', 2, 1),
(3, 'global', 'Are official government visa fees included in consultancy charges?', 'Government visa fees are displayed transparently when verified by our compliance team from official portals and are clearly separated from company service charges and agent consultancy fees. Border does not collect government visa fees unless explicitly authorized.', 3, 1),
(4, 'global', 'Does OCR passport extraction mean my passport is officially verified?', 'No. Automated OCR extraction and manual admin document reviews check legibility and date consistency, but official verification only occurs when an authorized verification API integration confirms the record.', 4, 1);

-- 14. SEO METADATA DEFAULTS
INSERT IGNORE INTO seo_pages (route_path, page_title, meta_title, meta_description, target_keyword, h1_heading, robots_index, include_in_sitemap) VALUES
('/', 'Home', 'BORDER | Global Immigration & Verified Visa Agent Platform', 'Discover global immigration pathways across 197 countries, compare verified licensed immigration agents, and manage your visa application securely.', 'global immigration platform', 'Your Gateway to a World Without Borders', 1, 1),
('/countries', 'Countries', 'Explore 197 Immigration Destinations | BORDER', 'Browse 197 configurable destination countries, official immigration links, available visa services, and verified consultants.', 'immigration countries catalog', 'Explore Global Destinations', 1, 1),
('/visa-services', 'Visa Services', 'International Visa Categories & Services | BORDER', 'Compare tourist, student, work, skilled migration, investor, and digital nomad visa services worldwide.', 'international visa services', 'Global Visa Services', 1, 1),
('/agents', 'Find Agents', 'Verified Immigration Agents & Consultants Marketplace | BORDER', 'Compare licensed immigration agents by country, visa category, experience, languages, and verified client ratings.', 'verified immigration agents', 'Verified Immigration Marketplace', 1, 1),
('/pricing', 'Agent Pricing', 'Agent Annual Subscription Packages | BORDER', 'Transparent yearly membership plans for licensed immigration consultants and global mobility firms.', 'immigration agent subscription', 'Partner Subscription Packages', 1, 1);
