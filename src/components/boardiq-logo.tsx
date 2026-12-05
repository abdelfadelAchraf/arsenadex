import Image from 'next/image';

export function BoardIQLogo({ symbol = false }: { symbol?: boolean }) {
  if (symbol) {
    return <Image className="boardiq-symbol" src="/boardiq/boardiq-symbol-color.svg" width={340} height={340} alt="" />;
  }

  return <Image className="boardiq-logo" src="/boardiq/boardiq-horizontal-color.svg" width={900} height={247} alt="BoardIQ" />;
}
