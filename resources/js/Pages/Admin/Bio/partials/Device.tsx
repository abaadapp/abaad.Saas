import { type PointerEvent, type ReactNode, type SyntheticEvent, useEffect, useRef, useState } from 'react';

/**
 * أجهزةٌ مرسومةٌ بأيدينا (CSS وSVG): جوالٌ بإطارِ تيتانيوم، ولوحيّ، وحاسوبٌ محمول. لا صورةَ لشركةٍ ولا شعار.
 * ‎tilt‎ تُميل الجهازَ مع المؤشّر؛ وفي معاينة التعديل يقف مستقيمًا فيُضغط على العنصر نفسِه. ولا ميلَ لمن طلب تقليلَ الحركة.
 */
export type Kind = 'phone' | 'tablet' | 'laptop';
/** ما يزيده الجهازُ على شاشته: [عرضًا، ارتفاعًا] */
export const BEZEL: Record<Kind, [number, number]> = { phone: [24, 24 + 26], tablet: [32, 32], laptop: [22, 22 + 34] };

const METAL = 'linear-gradient(135deg,#d9d6d0 0%,#8d8a84 18%,#4f4d49 40%,#a7a39c 62%,#5a5854 82%,#c9c5be 100%)';
const still = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Device({ kind, width, height, tilt, children }: { kind: Kind; width: number; height: number; tilt?: boolean; children: ReactNode }) {
    const body = useRef<HTMLDivElement>(null);
    // شريطُ الحالة خلف الكاميرا يأخذ خلفيّةَ الصفحة التي على الشاشة، ويتبعها حين يُعاد رسمُها
    const [ground, setGround] = useState('#fff');
    const watch = useRef<MutationObserver | null>(null);
    useEffect(() => () => watch.current?.disconnect(), []);
    const loaded = (e: SyntheticEvent) => {
        const doc = (e.target as HTMLIFrameElement).contentDocument, view = doc?.defaultView;
        if (!doc?.body || !view) return;
        const read = () => setGround(view.getComputedStyle(doc.body).backgroundColor || '#fff');
        read();
        watch.current?.disconnect();
        if (doc.head) {
            watch.current = new MutationObserver(read);
            watch.current.observe(doc.head, { subtree: true, childList: true, characterData: true });
        }
    };
    const lean = (x: number, y: number) => {
        if (body.current) body.current.style.transform = `rotateY(${x}deg) rotateX(${y}deg)`;
    };
    const move = (e: PointerEvent<HTMLDivElement>) => {
        if (!tilt || still()) return;
        const r = e.currentTarget.getBoundingClientRect();
        lean(((e.clientX - r.left) / r.width - 0.5) * 16, -((e.clientY - r.top) / r.height - 0.5) * 10);
    };
    const rest = () => tilt && !still() && lean(-7, 3);
    // من العرض الكامل إلى التعديل يعود مستقيمًا: ما أماله المؤشّرُ لا يزول وحدَه
    useEffect(() => {
        if (!body.current) return;
        body.current.style.transform = tilt && !still() ? 'rotateY(-7deg) rotateX(3deg)' : '';
    }, [tilt]);

    return (
        <div data-device={kind} onLoad={loaded} onPointerMove={move} onPointerLeave={rest} className="relative mx-auto" style={{ width: width + BEZEL[kind][0] + (kind === 'laptop' ? 56 : 0), perspective: tilt ? 1400 : undefined, direction: 'ltr' }}>
            <div ref={body} className={tilt ? 'transition-transform duration-300 ease-out motion-reduce:transition-none' : undefined} style={tilt && !still() ? { transform: 'rotateY(-7deg) rotateX(3deg)', transformStyle: 'preserve-3d' } : undefined}>
                {kind === 'laptop' ? <Laptop width={width} height={height}>{children}</Laptop> : <Slab kind={kind} width={width} height={height} ground={ground}>{children}</Slab>}
            </div>
        </div>
    );
}

function Glare() {
    return <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(115deg,rgba(255,255,255,0.16) 0%,rgba(255,255,255,0.05) 24%,transparent 38%)', borderRadius: 'inherit' }} />;
}

function Slab({ kind, width, height, ground, children }: { kind: 'phone' | 'tablet'; width: number; height: number; ground: string; children: ReactNode }) {
    const phone = kind === 'phone';
    const outer = phone ? 52 : 34;

    return (
        <div className="relative" style={{ padding: 4, borderRadius: outer, background: METAL, boxShadow: '0 30px 50px -22px rgba(0,0,0,0.45),0 10px 22px -12px rgba(0,0,0,0.3),inset 0 0 1px 1px rgba(255,255,255,0.45)' }}>
            {phone && (
                <span aria-hidden>
                    <i className="absolute -left-[3px] top-[16%] h-[5%] w-[3px] rounded-s-[3px]" style={{ background: METAL }} />
                    <i className="absolute -left-[3px] top-[24%] h-[9%] w-[3px] rounded-s-[3px]" style={{ background: METAL }} />
                    <i className="absolute -left-[3px] top-[35%] h-[9%] w-[3px] rounded-s-[3px]" style={{ background: METAL }} />
                    <i className="absolute -right-[3px] top-[27%] h-[13%] w-[3px] rounded-e-[3px]" style={{ background: METAL }} />
                </span>
            )}
            <div className="relative bg-[#0b0b0c]" style={{ padding: phone ? 8 : 12, borderRadius: outer - 4 }}>
                {!phone && <span aria-hidden className="absolute left-1/2 top-[4px] size-[5px] -translate-x-1/2 rounded-full bg-[#22262e]" />}
                <div data-screen className="relative overflow-hidden" style={{ width, borderRadius: phone ? 38 : 14, background: ground }}>
                    {phone && (
                        <div aria-hidden className="relative h-[26px]">
                            <span className="absolute left-1/2 top-[5px] flex h-[18px] w-[76px] -translate-x-1/2 items-center justify-end rounded-full bg-black pe-[7px]"><i className="size-[7px] rounded-full bg-[#171c29] shadow-[inset_0_0_2px_#3b4c74]" /></span>
                        </div>
                    )}
                    <div className="relative overflow-hidden" style={{ width, height }}>{children}</div>
                    <Glare />
                </div>
            </div>
        </div>
    );
}

const KEYS = [14, 14, 13, 12, 9];
function Laptop({ width, height, children }: { width: number; height: number; children: ReactNode }) {
    return (
        <div className="relative" style={{ filter: 'drop-shadow(0 22px 26px rgba(0,0,0,0.28))' }}>
            <div className="relative mx-auto" style={{ width: width + 22, padding: 3, borderRadius: '18px 18px 4px 4px', background: METAL }}>
                <div className="relative bg-[#0b0b0c]" style={{ padding: 8, borderRadius: '15px 15px 2px 2px' }}>
                    <span aria-hidden className="absolute left-1/2 top-[2px] size-[4px] -translate-x-1/2 rounded-full bg-[#22262e]" />
                    <div className="relative overflow-hidden rounded-[4px] bg-white" style={{ width, height }}>
                        {children}
                        <Glare />
                    </div>
                </div>
            </div>
            <div aria-hidden className="relative mx-auto h-[5px] rounded-b-[3px] bg-[#2c2b29]" style={{ width: (width + 22) * 0.9 }} />
            <div aria-hidden className="relative" style={{ height: 30, width: width + 78, background: 'linear-gradient(#cfccc6,#a9a6a0)', clipPath: 'polygon(3.5% 0,96.5% 0,100% 100%,0 100%)' }}>
                <div className="mx-auto flex w-[82%] flex-col gap-[1.5px] pt-[3px]">
                    {KEYS.slice(0, 3).map((n, i) => (
                        <div key={i} className="flex justify-center gap-[2px]">{Array.from({ length: n }, (_, k) => <i key={k} className="h-[4px] flex-1 rounded-[1px] bg-[#3a3936]" />)}</div>
                    ))}
                </div>
                <i className="absolute bottom-[2px] left-1/2 h-[7px] w-[24%] -translate-x-1/2 rounded-[2px] bg-[#bdbab4] shadow-[inset_0_0_1px_#77746f]" />
            </div>
            <div aria-hidden className="h-[7px] rounded-b-[12px]" style={{ width: width + 78, background: METAL }} />
        </div>
    );
}
