import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Privacy Policy",
    description:
        "How The Daily Prophet (Unofficial Fan Project) collects, uses, and protects user information.",
};

export default function PrivacyPolicyPage() {
    return (
        <article className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
            <div className="border-t-[3px] border-foreground/85 pt-0.5">
                <div className="border-t border-gold/65" />
            </div>

            <div className="space-y-8 p-6 sm:p-10">
                <header className="space-y-2 border-b border-border pb-6">
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Editorial Registry · Data Governance
                    </p>
                    <h1 className="font-display text-3xl font-semibold tracking-wide sm:text-4xl">
                        Privacy Policy
                    </h1>
                    <p className="font-mono text-xs text-muted-foreground">
                        Effective Date: December 11, 2026 · Non-Commercial Fan Project
                    </p>
                </header>

                <div className="space-y-6 font-serif text-[16px] leading-relaxed text-card-foreground/90">
                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            1. Overview &amp; Scope
                        </h2>
                        <p>
                            <em>The Daily Prophet</em> is an unofficial, non-commercial
                            full-stack web application built for educational and portfolio
                            purposes by Srinjay Dasgupta and Rajarshi Nath. This Privacy
                            Policy explains what information is collected when you register,
                            publish dispatches, exchange direct messages, or optionally link a
                            public <code>harrypotter.com</code> profile, and how that data is
                            handled.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            2. Information We Collect
                        </h2>
                        <ul className="list-disc space-y-2 pl-5">
                            <li>
                                <strong>Account &amp; Profile Details:</strong> Your display
                                name, unique username, email address, securely hashed password,
                                optional biography, and profile avatar image.
                            </li>
                            <li>
                                <strong>
                                    Optional Public <code>harrypotter.com</code> Profile Linking:
                                </strong>{" "}
                                If you choose to link a public <code>harrypotter.com</code>{" "}
                                profile URL, we temporarily ask you to prepend a random Unicode
                                character to your public display name to verify ownership, then
                                import only your publicly visible Hogwarts House, wand
                                specifications, and Patronus name.{" "}
                                <strong>
                                    We never ask for, collect, or store your{" "}
                                    <code>harrypotter.com</code> password, session cookies, or
                                    private account credentials.
                                </strong>
                            </li>
                            <li>
                                <strong>User-Generated Content &amp; Correspondence:</strong>{" "}
                                Dispatches (posts), captions, uploaded media plates, comments,
                                likes, saved bookmarks, follower connections, and real-time
                                direct messages (&ldquo;Owl Post&rdquo;).
                            </li>
                            <li>
                                <strong>Technical &amp; Browser Storage Data:</strong>{" "}
                                Authentication tokens (JWT), email activation codes, standard
                                server request logs (IP address, browser user-agent,
                                timestamps), and local browser storage keys (<code>theme</code>{" "}
                                and <code>dp-house</code>) used solely to preserve your theme
                                preferences.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            3. How We Use Information
                        </h2>
                        <p>Your information is used strictly to operate the platform:</p>
                        <ul className="list-disc space-y-1.5 pl-5">
                            <li>
                                Authenticate your account, send one-time email verification
                                codes, and prevent unauthorized access.
                            </li>
                            <li>
                                Display your chosen House theme, wand traits, Patronus emblem,
                                dispatches, and social interactions to other members.
                            </li>
                            <li>
                                Deliver real-time Owl Post messages between correspondents.
                            </li>
                            <li>
                                Maintain service security, prevent abuse, and debug technical
                                issues. We do not sell, rent, or monetize personal data, nor do
                                we run third-party advertising trackers.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            4. Storage &amp; Infrastructure Providers
                        </h2>
                        <p>
                            Account records and social graphs are stored in PostgreSQL, direct
                            messages are stored in MongoDB, and user-uploaded images are
                            stored in Cloudflare R2 object storage via presigned upload URLs.
                            Transactional activation emails are dispatched through our
                            configured SMTP mail provider. Each provider processes data solely
                            to host and deliver application functionality.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            5. Data Retention &amp; Your Rights
                        </h2>
                        <p>
                            We retain your account data while your account remains active. You
                            may update your profile details, unlink your Wizarding profile,
                            delete your dispatches, or request full deletion of your account
                            and associated records at any time. In accordance with applicable
                            Indian data protection principles (including the Digital Personal
                            Data Protection Act, 2023), you have the right to access, correct,
                            withdraw consent for, or request erasure of your personal data.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            6. Children&apos;s Privacy
                        </h2>
                        <p>
                            This platform is not directed at children under 13 years of age
                            (or minors under 18 without verifiable parental consent in India).
                            If you believe a minor has registered without consent, please
                            contact us so we can promptly remove the account.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            7. Contact &amp; Grievance Redressal
                        </h2>
                        <p>
                            For privacy questions, data access/deletion requests, or
                            grievances, contact the project maintainer at{" "}
                            <a
                                href="mailto:dasguptasrinjay2004@gmail.com"
                                className="font-mono text-sm text-gold underline underline-offset-4"
                            >
                                dasguptasrinjay2004@gmail.com
                            </a>
                            .
                        </p>
                    </section>
                </div>
            </div>
        </article>
    );
}