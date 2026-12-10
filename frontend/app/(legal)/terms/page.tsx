import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Terms & Conditions",
    description:
        "Terms of use for The Daily Prophet unofficial fan social platform.",
};

export default function TermsAndConditionsPage() {
    return (
        <article className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
            <div className="border-t-[3px] border-foreground/85 pt-0.5">
                <div className="border-t border-gold/65" />
            </div>

            <div className="space-y-8 p-6 sm:p-10">
                <header className="space-y-2 border-b border-border pb-6">
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Charter of Correspondence · Terms of Use
                    </p>
                    <h1 className="font-display text-3xl font-semibold tracking-wide sm:text-4xl">
                        Terms &amp; Conditions
                    </h1>
                    <p className="font-mono text-xs text-muted-foreground">
                        Effective Date: December 11, 2026 · Non-Commercial Fan Project
                    </p>
                </header>

                <div className="space-y-6 font-serif text-[16px] leading-relaxed text-card-foreground/90">
                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            1. Acceptance of Terms
                        </h2>
                        <p>
                            By accessing or creating an account on <em>The Daily Prophet</em>,
                            you agree to be bound by these Terms &amp; Conditions and our
                            Privacy Policy. If you do not agree, please discontinue use of the
                            application.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            2. Unofficial, Non-Commercial Nature
                        </h2>
                        <p>
                            <em>The Daily Prophet</em> is an independent, non-commercial fan
                            project created solely for educational and software engineering
                            demonstration purposes. It is not an official Warner Bros.,
                            Wizarding World, or J.K. Rowling service, and no commercial fees,
                            subscriptions, or paid perks are offered.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            3. Accounts &amp; External Profile Linking
                        </h2>
                        <ul className="list-disc space-y-1.5 pl-5">
                            <li>
                                You are responsible for safeguarding your account password and
                                all activity under your username.
                            </li>
                            <li>
                                You may only link a public <code>harrypotter.com</code> profile
                                that you legitimately own and control. Attempting to claim or
                                impersonate another person&apos;s profile is prohibited.
                            </li>
                            <li>
                                Never enter your <code>harrypotter.com</code> password into
                                this site; verification relies exclusively on a temporary
                                display-name character check on your public profile page.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            4. User Content &amp; Acceptable Conduct
                        </h2>
                        <p>
                            You retain ownership of the original text and media you post, and
                            you grant <em>The Daily Prophet</em> a non-exclusive, revocable
                            license to host, display, and transmit that content solely to
                            operate the platform. You agree not to:
                        </p>
                        <ul className="list-disc space-y-1.5 pl-5">
                            <li>
                                Upload unlawful, defamatory, harassing, hateful, sexually
                                explicit, or copyright-infringing material.
                            </li>
                            <li>
                                Impersonate real individuals, staff, or official franchise
                                entities in a misleading manner.
                            </li>
                            <li>
                                Scrape, reverse-engineer, flood, or disrupt the API, WebSocket
                                endpoints, or storage buckets.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            5. Intellectual Property
                        </h2>
                        <p>
                            Original source code is licensed under the MIT License as stated
                            in the project repository. All <em>Harry Potter</em> and{" "}
                            <em>Wizarding World</em> names, house titles, and lore remain the
                            exclusive intellectual property of Warner Bros. Entertainment Inc.
                            and J.K. Rowling.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            6. Disclaimer of Warranties &amp; Limitation of Liability
                        </h2>
                        <p>
                            Because this is an educational portfolio project, the service is
                            provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
                            basis without warranties of uptime, data persistence, or fitness
                            for a particular purpose. The project authors are not liable for
                            any data loss, service interruption, or indirect damages arising
                            from use of the platform. We reserve the right to modify, suspend,
                            or reset the service or terminate accounts that violate these
                            terms.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            7. Governing Law
                        </h2>
                        <p>
                            These Terms are governed by and construed in accordance with the
                            laws of India, with courts in West Bengal, India having
                            jurisdiction over any disputes.
                        </p>
                    </section>
                </div>
            </div>
        </article>
    );
}