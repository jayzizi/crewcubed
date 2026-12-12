// [CREW-CUBED] Texts the Crew Cubed screens add to the mobile app, in every language the app ships.
// They live here, not in packages/i18n, so a Rerun update to its message files never clashes with them:
// messages.ts merges them into each pack when it loads.
import type { Locale } from '@rerun/i18n'

type CrewCubedTexts = { mobileCoworker: { look: { cubeHint: string; openWeb: string } }; mobileSettings: { preferences: { sourceCode: string } } }

export const CREW_CUBED_MESSAGES: Record<Locale, CrewCubedTexts> = {
    en: { mobileCoworker: { look: { cubeHint: "Each coworker wears one of our cube agents. To give it another one, open Crew Cubed on the web, then this coworker's Appearance.", openWeb: 'Open on the web' } }, mobileSettings: { preferences: { sourceCode: 'Source code' } } },
    fr: { mobileCoworker: { look: { cubeHint: "Chaque collègue porte l'un de nos agents cubes. Pour lui en donner un autre, ouvrez Crew Cubed sur le web, puis l'Apparence de ce collègue.", openWeb: 'Ouvrir sur le web' } }, mobileSettings: { preferences: { sourceCode: 'Code source' } } },
    es: { mobileCoworker: { look: { cubeHint: 'Cada compañero lleva uno de nuestros agentes cubo. Para darle otro, abre Crew Cubed en la web y luego la Apariencia de este compañero.', openWeb: 'Abrir en la web' } }, mobileSettings: { preferences: { sourceCode: 'Código fuente' } } },
    pt: { mobileCoworker: { look: { cubeHint: 'Cada colega usa um dos nossos agentes cubo. Para dar outro a ele, abra o Crew Cubed na web e depois a Aparência deste colega.', openWeb: 'Abrir na web' } }, mobileSettings: { preferences: { sourceCode: 'Código-fonte' } } },
    de: { mobileCoworker: { look: { cubeHint: 'Jeder Kollege trägt einen unserer Würfel-Agenten. Um ihm einen anderen zu geben, öffne Crew Cubed im Web und dann das Aussehen dieses Kollegen.', openWeb: 'Im Web öffnen' } }, mobileSettings: { preferences: { sourceCode: 'Quellcode' } } },
    tr: { mobileCoworker: { look: { cubeHint: "Her iş arkadaşı küp ajanlarımızdan birini taşır. Ona başka birini vermek için Crew Cubed'i web'de açın, ardından bu iş arkadaşının Görünüm ayarına gidin.", openWeb: "Web'de aç" } }, mobileSettings: { preferences: { sourceCode: 'Kaynak kodu' } } },
    ar: { mobileCoworker: { look: { cubeHint: 'يرتدي كل زميل أحد وكلاء المكعبات لدينا. لمنحه مكعبًا آخر، افتح Crew Cubed على الويب، ثم المظهر الخاص بهذا الزميل.', openWeb: 'فتح على الويب' } }, mobileSettings: { preferences: { sourceCode: 'الشيفرة المصدرية' } } },
    zh: { mobileCoworker: { look: { cubeHint: '每位同事都是我们的一个立方体代理。要换一个，请在网页上打开 Crew Cubed，然后进入这位同事的外观设置。', openWeb: '在网页上打开' } }, mobileSettings: { preferences: { sourceCode: '源代码' } } },
    'zh-TW': { mobileCoworker: { look: { cubeHint: '每位同事都是我們的一個立方體代理。要換一個，請在網頁上開啟 Crew Cubed，然後進入這位同事的外觀設定。', openWeb: '在網頁上開啟' } }, mobileSettings: { preferences: { sourceCode: '原始碼' } } },
    he: { mobileCoworker: { look: { cubeHint: 'כל עמית לובש אחד מסוכני הקוביות שלנו. כדי לתת לו אחר, פתחו את Crew Cubed באתר, ואז את המראה של העמית הזה.', openWeb: 'פתיחה באתר' } }, mobileSettings: { preferences: { sourceCode: 'קוד מקור' } } },
    ko: { mobileCoworker: { look: { cubeHint: '모든 동료는 우리의 큐브 에이전트 중 하나를 입고 있습니다. 다른 큐브로 바꾸려면 웹에서 Crew Cubed를 열고 이 동료의 모양 설정으로 이동하세요.', openWeb: '웹에서 열기' } }, mobileSettings: { preferences: { sourceCode: '소스 코드' } } },
    ro: { mobileCoworker: { look: { cubeHint: 'Fiecare coleg poartă unul dintre agenții noștri cub. Ca să-i dai altul, deschide Crew Cubed pe web, apoi Aspectul acestui coleg.', openWeb: 'Deschide pe web' } }, mobileSettings: { preferences: { sourceCode: 'Cod sursă' } } },
    uk: { mobileCoworker: { look: { cubeHint: 'Кожен колега носить одного з наших агентів-кубів. Щоб дати йому іншого, відкрийте Crew Cubed у вебі, а потім Вигляд цього колеги.', openWeb: 'Відкрити у вебі' } }, mobileSettings: { preferences: { sourceCode: 'Вихідний код' } } },
    nl: { mobileCoworker: { look: { cubeHint: 'Elke collega draagt een van onze kubusagenten. Om een andere te geven, open je Crew Cubed op het web en daarna het Uiterlijk van deze collega.', openWeb: 'Openen op het web' } }, mobileSettings: { preferences: { sourceCode: 'Broncode' } } },
    vi: { mobileCoworker: { look: { cubeHint: 'Mỗi đồng nghiệp mang một trong các tác tử khối lập phương của chúng tôi. Để đổi sang khối khác, hãy mở Crew Cubed trên web, rồi vào Giao diện của đồng nghiệp này.', openWeb: 'Mở trên web' } }, mobileSettings: { preferences: { sourceCode: 'Mã nguồn' } } },
    ja: { mobileCoworker: { look: { cubeHint: '同僚はそれぞれ、私たちのキューブエージェントのひとつを身につけています。別のキューブにするには、ウェブで Crew Cubed を開き、この同僚の外観を開いてください。', openWeb: 'ウェブで開く' } }, mobileSettings: { preferences: { sourceCode: 'ソースコード' } } },
}

// A pack with the Crew Cubed texts of its language added, typed so `t()` knows their keys.
export function withCrewCubedTexts<T extends object>(locale: Locale, pack: T): T & CrewCubedTexts {
    const extra = CREW_CUBED_MESSAGES[locale]
    const merged = { ...pack } as Record<string, unknown>
    for (const [namespace, groups] of Object.entries(extra)) {
        const current = (merged[namespace] ?? {}) as Record<string, unknown>
        const next: Record<string, unknown> = { ...current }
        for (const [group, texts] of Object.entries(groups as Record<string, object>)) next[group] = { ...((current[group] as object) ?? {}), ...texts }
        merged[namespace] = next
    }
    return merged as T & CrewCubedTexts
}
