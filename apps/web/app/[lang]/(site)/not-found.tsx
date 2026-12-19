import Link from "next/link";
import { Container } from "@/components/site/ui";
import { getI18n, href } from "@/lib/i18n";

export default async function NotFound() {
  const { locale, t } = await getI18n();
  return (
    <Container className="flex flex-col items-start gap-4 py-24">
      <h1 className="text-[length:var(--text-display)]">{t.notFound.title}</h1>
      <p className="text-lg text-ink-soft">{t.notFound.body}</p>
      <Link href={href(locale)} className="btn btn-gold">
        {t.notFound.home}
      </Link>
    </Container>
  );
}
