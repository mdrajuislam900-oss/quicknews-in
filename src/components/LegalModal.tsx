import { CheckCircle2, Mail, MapPin, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { QuickNewsLogo } from './QuickNewsLogo';

export type LegalPageId =
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'disclaimer';

interface LegalModalProps {
  activePage: LegalPageId | null;
  onSelectPage: (page: LegalPageId) => void;
  onClose: () => void;
}

const LEGAL_TABS: { id: LegalPageId; label: string }[] = [
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'disclaimer', label: 'Disclaimer' },
];

export function LegalModal({ activePage, onSelectPage, onClose }: LegalModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Editorial Tip / Correction');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!activePage) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [activePage, onClose]);

  useEffect(() => {
    setSubmitted(false);
  }, [activePage]);

  if (!activePage) return null;

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#fcfcfa] dark:bg-[#121210] border border-[#e4e1d9] dark:border-[#2a2925] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#e4e1d9] dark:border-[#2a2925] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded-sm"
              aria-label="Close and return to homepage"
            >
              <QuickNewsLogo variant="compact" />
            </button>
            <span aria-hidden="true" className="text-[#c5c1b7] dark:text-[#44423c]">
              ·
            </span>
            <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e]">
              Legal &amp; Info
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center text-[#474540] dark:text-[#b5b2aa] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div
          role="tablist"
          aria-label="Legal and information pages"
          className="px-5 sm:px-7 border-b border-[#e4e1d9] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#161513] flex items-center gap-5 overflow-x-auto no-scrollbar shrink-0"
        >
          {LEGAL_TABS.map((tab) => {
            const isActive = tab.id === activePage;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectPage(tab.id)}
                className={`relative py-3 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  isActive
                    ? 'font-bold text-[#dc2626] dark:text-[#fb923c]'
                    : 'font-medium text-[#5a5853] dark:text-[#a8a59e] hover:text-[#141413] dark:hover:text-[#f2f1ed]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#dc2626] to-[#ea580c]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 sm:py-8 text-[15px] leading-relaxed text-[#2c2b28] dark:text-[#dedbd3]">
          {activePage === 'about' && (
            <div className="space-y-5">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]"
                >
                  About QuickNews IN
                </h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#b91c1c] dark:text-[#fb923c]">
                  Fast. Fresh. India First.
                </p>
              </div>
              <p>
                <strong>QuickNews IN</strong> is an independent digital newsroom dedicated to delivering concise, well-structured, and timely reporting across India—with focused regional coverage from <strong>West Bengal</strong>, including Kolkata, Howrah, Malda, and North Bengal.
              </p>
              <p>
                Our desks track breaking national developments, state governance, civic infrastructure, power and transport updates, technology, markets, sports, and culture. Every story is formatted for rapid comprehension with crisp bullet-point highlights alongside full editorial context.
              </p>
              <div className="pt-2 border-t border-[#e4e1d9] dark:border-[#2a2925] space-y-2.5">
                <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0]">
                  Our Core Desks
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#474540] dark:text-[#c7c4bc]">
                  <li><strong>Top News &amp; India:</strong> Verified national policy, economic, and public-interest reporting.</li>
                  <li><strong>West Bengal Desk:</strong> Ground-level updates spanning Kolkata, North Bengal, Malda, Siliguri, and civic utilities.</li>
                  <li><strong>Jobs &amp; Recruitment Board:</strong> Curated government, PSU, utility field, and private-sector job alerts pointing directly to official application portals.</li>
                  <li><strong>Tech, Business, Sports &amp; Entertainment:</strong> Balanced daily briefings free of sensational clickbait.</li>
                </ul>
              </div>
              <p className="text-sm text-[#5a5853] dark:text-[#a8a59e]">
                QuickNews IN upholds clear editorial standards: factual verification before publication, prompt corrections when warranted, and transparent separation between news reporting, opinion, and sponsored advertising units.
              </p>
            </div>
          )}

          {activePage === 'contact' && (
            <div className="space-y-6">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]"
                >
                  Contact Us
                </h2>
                <p className="mt-1.5 text-sm text-[#5a5853] dark:text-[#a8a59e]">
                  Reach the QuickNews IN editorial desk for story tips, factual corrections, recruitment updates, or advertising inquiries.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925] space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-[#141413] dark:text-[#f5f4f0]">
                    <Mail className="w-4 h-4 text-[#b91c1c] dark:text-[#fb923c]" />
                    Editorial &amp; Corrections
                  </p>
                  <p className="text-[#474540] dark:text-[#c7c4bc]">editorial@quicknewsin.example</p>
                  <p className="text-xs text-[#696660] dark:text-[#98958d]">Response within 24–48 business hours</p>
                </div>
                <div className="p-4 bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925] space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-[#141413] dark:text-[#f5f4f0]">
                    <MapPin className="w-4 h-4 text-[#b91c1c] dark:text-[#fb923c]" />
                    Newsroom Presence
                  </p>
                  <p className="text-[#474540] dark:text-[#c7c4bc]">Kolkata · Malda · New Delhi</p>
                  <p className="text-xs text-[#696660] dark:text-[#98958d]">Mon–Sat, 9:00 AM – 7:00 PM IST</p>
                </div>
              </div>

              {submitted ? (
                <div className="p-5 bg-[#f0fdf4] dark:bg-[#0d2316] border border-[#bbf7d0] dark:border-[#14532d] text-[#166534] dark:text-[#86efac] flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold">Message recorded for our desk.</p>
                    <p className="mt-1 opacity-90">
                      Thank you for writing to QuickNews IN. Connect a form backend or email address in deployment settings to receive inquiries directly in your inbox.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5">
                        Your Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#dc2626]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#dc2626]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5">
                      Subject
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#dc2626]"
                    >
                      <option>Editorial Tip / Correction</option>
                      <option>Job Listing Update / Removal</option>
                      <option>Advertising &amp; Partnerships</option>
                      <option>General Feedback</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your inquiry or link to the relevant article..."
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#dc2626]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#dc2626] to-[#ea580c] hover:from-[#b91c1c] hover:to-[#c2410c] transition-all cursor-pointer"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </div>
          )}

          {activePage === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]"
                >
                  Privacy Policy
                </h2>
                <p className="mt-1 text-xs text-[#696660] dark:text-[#98958d]">
                  Effective Date: 1 January 2026
                </p>
              </div>
              <p>
                At <strong>QuickNews IN</strong>, protecting reader privacy is a core priority. This Privacy Policy outlines the types of information that may be collected when you browse our India and West Bengal news coverage or Jobs &amp; Recruitment board, and how that information is used.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                1. Log Files &amp; Local Preferences
              </h3>
              <p>
                Like most digital publications, standard server logs may record non-personally identifiable details such as browser type, device screen size, referring pages, and approximate region solely for performance monitoring, security, and aggregate readership analytics. QuickNews IN also stores your Light/Dark reading theme preference locally inside your browser.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                2. Google AdSense &amp; Third-Party Advertising Cookies
              </h3>
              <p>
                QuickNews IN uses or may use <strong>Google AdSense</strong> and accredited third-party advertising vendors to serve ads across designated ad slots. Third-party vendors, including Google, use cookies (such as the DoubleClick cookie) to serve ads based on a user’s prior visits to this website or other sites on the internet.
              </p>
              <p>
                Google’s use of advertising cookies enables it and its partners to display relevant ads to readers. You may opt out of personalized advertising at any time by visiting{' '}
                <a
                  href="https://adssettings.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#b91c1c] dark:text-[#fb923c] hover:opacity-80"
                >
                  Google Ads Settings
                </a>{' '}
                or{' '}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#b91c1c] dark:text-[#fb923c] hover:opacity-80"
                >
                  aboutads.info
                </a>
                .
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                3. External Links
              </h3>
              <p>
                Our articles and Jobs &amp; Recruitment listings contain links to external third-party portals (including official government recruitment sites). QuickNews IN is not responsible for the privacy practices or cookie policies of external websites. We encourage readers to review each destination site’s own privacy notice.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                4. Updates &amp; Consent
              </h3>
              <p>
                By using QuickNews IN, you consent to this Privacy Policy. Material updates will be reflected on this page with an updated effective date. For privacy questions, please use the Contact Us tab.
              </p>
            </div>
          )}

          {activePage === 'terms' && (
            <div className="space-y-4">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]"
                >
                  Terms &amp; Conditions
                </h2>
                <p className="mt-1 text-xs text-[#696660] dark:text-[#98958d]">
                  Effective Date: 1 January 2026
                </p>
              </div>
              <p>
                By accessing or reading <strong>QuickNews IN</strong>, you agree to comply with these Terms &amp; Conditions. If you disagree with any part of these terms, please discontinue use of the site.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                1. Content Usage &amp; Intellectual Property
              </h3>
              <p>
                Unless otherwise credited, original headlines, summaries, editorial analysis, site design, and branding published on QuickNews IN are the property of QuickNews IN. You may share article links freely on social platforms with attribution, but republishing full articles verbatim without written permission is prohibited.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                2. Accuracy &amp; Editorial Corrections
              </h3>
              <p>
                We strive for accurate, timely reporting across India and West Bengal news desks. Because breaking stories and recruitment schedules evolve rapidly, details may be updated as official statements emerge. Readers spotting an error are encouraged to notify us via Contact Us.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                3. Permitted Use
              </h3>
              <p>
                You agree not to disrupt site infrastructure, deploy abusive scraping bots, or attempt unauthorized access to administrative or database endpoints. QuickNews IN reserves the right to modify or discontinue sections or features without prior notice.
              </p>
            </div>
          )}

          {activePage === 'disclaimer' && (
            <div className="space-y-4">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]"
                >
                  Disclaimer
                </h2>
                <p className="mt-1 text-xs text-[#696660] dark:text-[#98958d]">
                  Important Reader Notice · Last Updated January 2026
                </p>
              </div>
              <p>
                All news reports, summaries, regional dispatches, and recruitment notices published on <strong>QuickNews IN</strong> are provided in good faith for general informational purposes only. QuickNews IN makes no warranties regarding absolute completeness, uninterrupted availability, or future changes to third-party announcements.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                Jobs &amp; Recruitment Disclaimer
              </h3>
              <p>
                QuickNews IN is <strong>not</strong> a government agency, recruitment commission, or employer. Our Jobs tab curates publicly announced government, PSU, utility field, and private-sector openings solely for reader convenience.
              </p>
              <p>
                Before paying any application fee or submitting personal documents, candidates must carefully verify exact eligibility criteria, age limits, vacancy counts, reservation norms, and revised closing dates directly on the <strong>official recruiting organization’s portal or gazette notification</strong>. QuickNews IN never charges fees for job applications.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                External Links &amp; Advertising
              </h3>
              <p>
                Links directing readers outside QuickNews IN lead to websites outside our editorial control. Advertisements displayed via Google AdSense or partner networks do not constitute endorsement of the advertised product or service.
              </p>

              <h3 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0] pt-2">
                Sample &amp; Preview Content Notice
              </h3>
              <p>
                When live database credentials are not connected, QuickNews IN displays curated sample news articles and recruitment entries for demonstration. Connect your verified Firebase Realtime Database endpoints before publishing live news feeds.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#161513] flex items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-[#696660] dark:text-[#98958d]">
            © 2026 QuickNews IN. All rights reserved.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-[#141413] dark:text-[#f5f4f0] border border-[#d6d3ca] dark:border-[#34322d] hover:bg-white dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
