// arxiv.org/pdf/… with the domain swapped for Scholarly's lands here.
import ArxivLink, { arxivMetadata } from '../../../features/papers/ArxivLink';

type Props = { params: Promise<{ id: string[] }> };

export async function generateMetadata({ params }: Props) {
  return arxivMetadata('pdf', (await params).id);
}

export default async function Page({ params }: Props) {
  return <ArxivLink segments={(await params).id} />;
}
