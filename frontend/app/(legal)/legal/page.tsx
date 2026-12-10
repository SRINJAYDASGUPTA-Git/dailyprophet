import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Legal & IP Notices",
    description:
        "Trademark disclaimers, copyright attributions, open-source licenses, and rights-holder contact.",
};

export default function LegalNoticesPage() {
    return (
        <article className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
            <div className="border-t-[3px] border-foreground/85 pt-0.5">
                <div className="border-t border-gold/65" />
            </div>

            <div className="space-y-8 p-6 sm:p-10">
                <header className="space-y-2 border-b border-border pb-6">
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Colophon · Intellectual Property &amp; Attributions
                    </p>
                    <h1 className="font-display text-3xl font-semibold tracking-wide sm:text-4xl">
                        Legal &amp; IP Notices
                    </h1>
                    <p className="font-mono text-xs text-muted-foreground">
                        Last Updated: December 11, 2026
                    </p>
                </header>

                <div className="space-y-6 font-serif text-[16px] leading-relaxed text-card-foreground/90">
                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            1. Non-Affiliation &amp; Fan Project Declaration
                        </h2>
                        <p>
                            <em>The Daily Prophet</em> is an unofficial, non-commercial fan
                            project created strictly for educational and portfolio purposes.
                            It is not affiliated with, endorsed by, sponsored by, or officially
                            connected to Warner Bros. Entertainment Inc., J.K. Rowling,
                            Wizarding World Digital, Pottermore, or any of their subsidiaries
                            or affiliates.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            2. Trademark &amp; Copyright Attribution
                        </h2>
                        <p>
                            <em>Harry Potter</em>, <em>Wizarding World</em>,{" "}
                            <em>The Daily Prophet</em>, Hogwarts Houses (<em>Gryffindor</em>,{" "}
                            <em>Hufflepuff</em>, <em>Ravenclaw</em>, <em>Slytherin</em>),{" "}
                            <em>Patronus</em>, and all related characters, names, and indicia
                            are trademarks of and © Warner Bros. Entertainment Inc. Publishing
                            rights © J.K. Rowling. All third-party trademarks and copyrights
                            belong strictly to their respective owners.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            3. Original Artwork &amp; Open-Source Credits
                        </h2>
                        <ul className="list-disc space-y-1.5 pl-5">
                            <li>
                                <strong>Source Code:</strong> Original application code is
                                authored by Srinjay Dasgupta and Rajarshi Nath and licensed
                                under the MIT License. That license covers original code only
                                and grants no rights to third-party trademarks or lore.
                            </li>
                            <li>
                                <strong>House Crests &amp; Patronus Emblems:</strong> All
                                heraldic shield crests and monochrome Patronus silhouettes
                                served from this application are custom-created graphics rather
                                than hotlinked or redistributed official studio assets.
                            </li>
                            <li>
                                <strong>Typography &amp; UI Libraries:</strong> Typeset with
                                Google Fonts (<em>Cinzel</em>, <em>Newsreader</em>,{" "}
                                <em>Inter</em>, and <em>JetBrains Mono</em>) under the SIL Open
                                Font License, with UI primitives built on shadcn/ui and Lucide
                                icons.
                            </li>
                            <li>
                                <strong>Development Seed Media:</strong> Local sample fixtures
                                use CC0 avatars from DiceBear and stock photography from
                                Unsplash.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-foreground">
                            4. Rights-Holder Contact &amp; Takedown Requests
                        </h2>
                        <p>
                            We respect the intellectual property rights of all creators and
                            rights holders. If you represent a rights holder and have any
                            concerns regarding any name, reference, or content in this
                            project, please contact{" "}
                            <a
                                href="mailto:dasguptasrinjay2004@gmail.com"
                                className="font-mono text-sm text-gold underline underline-offset-4"
                            >
                                dasguptasrinjay2004@gmail.com
                            </a>{" "}
                            and the material will be modified or removed promptly.
                        </p>
                    </section>
                </div>
            </div>
        </article>
    );
}