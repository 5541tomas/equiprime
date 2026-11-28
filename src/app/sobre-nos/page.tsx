import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { STORE } from "@/lib/config";
import ines from "../../../public/sobre/ines.jpg";

export const metadata: Metadata = {
  title: "Sobre nós",
  description: "A Equi Prime é uma loja pensada por quem vive o mundo dos cavalos. Conheça a Inês e a história da loja.",
  alternates: { canonical: "/sobre-nos" },
};

export default function SobreNos() {
  return (
    <div>
      <section className="relative">
        <Image src={ines} alt="Inês a saltar um obstáculo num concurso de saltos" priority placeholder="blur" sizes="100vw"
          className="h-[52vh] min-h-72 w-full object-cover object-[60%_30%] md:h-[68vh]" />
      </section>

      <article className="mx-auto max-w-2xl px-4 py-14 md:py-20">
        <p className="eyebrow">Sobre nós</p>
        <h1 className="mt-3 font-serif text-5xl leading-tight">Olá, eu sou a Inês! 👋</h1>
        <div className="mt-8 space-y-5 text-lg leading-relaxed text-ink/85">
          <p>Cresci rodeada de cavalos e hoje não imagino a minha vida sem eles. Entre treinos, provas e dias passados no estábulo, aprendi que o que escolhemos para o nosso cavalo, do equipamento aos cuidados do dia a dia, tem um impacto real no conforto, na segurança e no desempenho de ambos.</p>
          <p>Só que encontrar produtos em que realmente se pode confiar nem sempre é fácil. Foi daí que nasceu a Equi Prime: uma loja pensada por quem vive este mundo, para quem o vive também.</p>
          <p>Cada artigo que vês aqui foi escolhido a dedo. Trabalho apenas com marcas reconhecidas e com produtos que uso e recomendo de verdade. <strong className="text-ink">Se não o poria no meu cavalo, não o vendo!</strong></p>
          <p>Somos online, mas não estás sozinho(a) nas tuas escolhas. Se tiveres dúvidas, manda mensagem! Terei todo o gosto em ajudar.</p>
          <p>Bem-vindo(a) à Equi Prime, onde a paixão pelos cavalos é levada a sério. 🐴</p>
        </div>
        <p className="mt-8 font-serif text-3xl italic">Inês</p>

        <div className="mt-12 flex flex-wrap gap-3">
          <a href={`https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent("Olá Inês! ")}`} target="_blank" rel="noopener" className="btn-whatsapp">Mandar mensagem</a>
          <Link href="/" className="btn">Ver a loja</Link>
        </div>
      </article>
    </div>
  );
}
