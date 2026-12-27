/*
 * 대화 연습 시나리오 데이터 (분기형 역할극)
 *
 * 시나리오 구조
 *   opening : 상대의 첫마디 { en, ko }
 *   turns[] : 사용자가 하는 말 4턴. 각 턴마다 같은 뜻을 세 가지 톤으로 말하는 선택지 3개
 *             (casual 캐주얼 / native 원어민 / formal 포멀) — { tone, en, ko, tip }
 *   replies[t][tone] : t번째 턴에서 tone을 골랐을 때 상대가 바로 하는 반응 { en, ko }
 *                      (t = 0..2는 다음 턴 질문까지 포함, t = 3은 마무리 반응)
 *
 * 그래서 선택마다 상대의 다음 대사가 실제로 달라집니다(턴마다 3갈래 분기).
 * Gemini 키를 연결하면 각 선택이 AI로 전달되어 대화가 끝없이 이어집니다(js/dialogue.js).
 */
window.DIALOGUE_SCENARIOS = [
  {
    id: "realestate",
    emoji: "🏢",
    image: "assets/scenes/realestate.jpg",
    title: "부동산 미팅",
    tag: "실무 · 딜 협상",
    desc: "해외 파트너와 cap rate·리파이낸싱·클로징 일정을 주고받아요.",
    classicLabel: "서울 오피스 전망 · 엑시트 캡",
    /* 세부 주제 풀 — 시나리오를 새로 시작할 때마다 직전 주제와 다른 것을 골라 첫 대사·첫 선택지로 씁니다(js/dialogue.js).
     * classic(대표 주제: 위 opening·turns·replies)은 오프라인 기본 분기 대화의 기준으로 남아 있습니다. */
    subTopics: [
      {
        key: "ops_call",
        label: "분기 실적 점검 콜",
        situation: "Alex (an LP) calls to review Q3 portfolio performance: distributions came in below plan. Alex wants to know what drove the gap and what the plan is for the rest of the year.",
        opening: {
          en: "Hi, thanks for jumping on the call. I'll be straight with you — Q3 distributions came in a touch below plan. Can you walk me through what drove the gap?",
          ko: "안녕하세요, 콜에 바로 들어와 주셔서 감사합니다. 솔직히 말씀드리면 3분기 분배금이 계획보다 조금 낮게 나왔어요. 어떤 부분이 원인이었는지 설명해 주시겠어요?"
        },
        options: [
          { tone: "casual", en: "Yeah, so — one big tenant asked for a rent holiday during a refit. That's basically the whole gap.", ko: "네, 그러니까 — 큰 임차인 한 곳이 시설 공사 중에 임대료 감면을 요청했어요. 차이의 거의 전부가 그거예요.", tip: "'rent holiday'는 리노베이션 기간 중 임대료를 한시적으로 감면해 주는 것을 말해요." },
          { tone: "native", en: "Mainly a timing issue — a couple of lease-up incentives landed in Q3, but they're one-off. Underlying NOI was actually up 2%.", ko: "주로 시점 문제예요 — 임대 유치 인센티브 몇 건이 3분기에 몰렸는데, 일회성 비용이에요. 기초 NOI는 오히려 2% 올랐어요.", tip: "'one-off'는 일회성, 'lease-up incentive'는 임대 유치 지원금이에요." },
          { tone: "formal", en: "The shortfall was driven by one-off leasing incentives and a temporary rent abatement for a major tenant. Core NOI grew 2% year on year.", ko: "차액은 일회성 임대 인센티브와 주요 임차인의 한시적 임대료 감면 때문이었습니다. 핵심 NOI는 전년 대비 2% 성장했습니다.", tip: "'abatement'는 임대료 감면, 'year on year'는 전년 대비예요." }
        ]
      },
      {
        key: "new_deal",
        label: "신규 매입 딜 소개 (물류센터)",
        situation: "You are pitching Alex a new acquisition opportunity — a core-plus logistics center in Bundang. Alex asks why the seller is exiting now and what the upside story is.",
        opening: {
          en: "I saw the teaser you sent on that Bundang logistics center. Before we go deeper — why is the seller exiting now, of all times?",
          ko: "보내주신 분당 물류센터 티저 잘 봤어요. 더 들어가기 전에 — 매도자가 왜 하필 지금 나오는 건가요?"
        },
        options: [
          { tone: "casual", en: "Their fund's winding down, so they need a clean exit before year-end. Nothing wrong with the asset — honestly, it's a bit of a fire sale.", ko: "그쪽 펀드가 청산 중이라 연말 전에 깔끔하게 정리해야 하거든요. 자산 자체 문제는 없어요 — 솔직히 싸게 나온 셈이죠.", tip: "'wind down'은 펀드·회사가 서서히 청산된다는 뜻, 'fire sale'은 급매를 말해요." },
          { tone: "native", en: "It's a fund wind-down — they're on the clock with year-end redemptions, which is exactly why we can get in at this price. The asset itself is solid.", ko: "펀드 청산 절차랍니다 — 연말 환매 일정이 정해져 있어서 오히려 저희가 이 가격에 들어갈 수 있는 거예요. 자산 자체는 탄탄해요.", tip: "'on the clock'은 기한에 쫓기고 있다는 구어 표현이에요." },
          { tone: "formal", en: "The seller's fund is in its wind-down phase ahead of year-end redemptions. The asset fundamentals are sound; the discount reflects timing, not quality.", ko: "매도자의 펀드가 연말 환매를 앞두고 청산 단계에 들어갔습니다. 자산 펀더멘털은 건전하며, 할인은 시점에서 비롯된 것입니다.", tip: "'reflect timing, not quality'는 기회를 강조하는 정중한 표현이에요." }
        ]
      },
      {
        key: "rate_hedge",
        label: "금리 헤지 · 변동금리 대응",
        situation: "Alex is worried about another rate hike and asks how you plan to hedge the floating-rate exposure on the Gangnam office tower loan.",
        opening: {
          en: "Our rates desk thinks another hike is on the table. How are you thinking about hedging the floating-rate exposure on the Gangnam tower?",
          ko: "저희 금리 데스크는 한 번 더 인상 가능성을 보고 있어요. 강남 타워 변동금리 노출은 어떻게 헤지하실 계획인가요?"
        },
        options: [
          { tone: "casual", en: "We're locking in a cap right now — floating's just too risky with the loan maturing next year.", ko: "지금 바로 금리 상한(캡)을 걸려고요 — 내년에 대출 만기가 오는데 변동금리는 너무 위험해요.", tip: "'lock in'은 금리·가격을 확정해 묶어 둔다는 뜻이에요." },
          { tone: "native", en: "We're buying a two-year cap and layering in a partial swap, so about 70% of the debt gets fixed.", ko: "2년짜리 캡을 사고 스왑을 일부 얹어서 부채의 약 70%를 고정금리로 바꿀 계획이에요.", tip: "'layer in'은 포지션을 나눠 차차 쌓는 다는 뜻, 'swap'은 고정·변동 금리 교환이에요." },
          { tone: "formal", en: "We intend to purchase a two-year interest rate cap alongside a partial swap, fixing roughly 70% of the debt.", ko: "2년 만기 금리 상한과 부분 스왑을 함께 매입해 부채의 약 70%를 고정할 계획입니다.", tip: "'intend to'는 계획을 격식 있게 밝히는 표현이에요." }
        ]
      },
      {
        key: "tenant_risk",
        label: "앵커 임차인 이탈 우려",
        situation: "Alex heard that the anchor tenant of your office building may leave or downsize. Alex asks how much rent is at risk and what your contingency is.",
        opening: {
          en: "We just got word that your anchor tenant is reviewing its space needs. How much of the rent roll is really at risk here?",
          ko: "앵커 임차인이 사무실 규모를 재검토하고 있다는 소식을 들었어요. 임대 수입 중 실제로 위험한 규모가 얼마나 되죠?"
        },
        options: [
          { tone: "casual", en: "Worst case? About 18% of the rent roll. But their lease runs to 2029, so they can't just walk.", ko: "최악의 경우요? 임대 수입의 18% 정도요. 그런데 계약이 2029년까지라서 그냥 나갈 수는 없어요.", tip: "'rent roll'은 건물 전체 임대차 계약·임대 수입 명세를 말해요." },
          { tone: "native", en: "About 18% by income, but we're protected — the lease has a five-year term and a hefty break fee. I'd call the risk manageable.", ko: "수입 기준 18% 정도인데 보호 장치가 있어요 — 5년 계약에 위약금도 만만치 않거든요. 관리 가능한 수준이라고 봐요.", tip: "'hefty break fee'는 상당한 해지 위약금이라는 뜻이에요." },
          { tone: "formal", en: "Exposure is approximately 18% of rental income; however, the lease is secured through 2029 with a substantial early-termination penalty. We consider the risk contained.", ko: "임대 수입의 약 18%에 노출되어 있으나, 2029년까지 보장된 계약에 상당한 중도 해지 위약금이 있습니다. 리스크는 통제 가능하다고 판단합니다.", tip: "'exposure is ~'와 'risk contained'는 리스크 보고에서 자주 쓰는 표현이에요." }
        ]
      },
      {
        key: "due_diligence",
        label: "실사 중 발견된 권리 문제",
        situation: "During due diligence, counsel flagged a title issue — a rooftop antenna lease that was never recorded. Alex wants your explanation and how you'll resolve it before closing.",
        opening: {
          en: "Counsel flagged a title issue in the due diligence file — something about the rooftop lease. Have you seen the note? What's your read on it?",
          ko: "법무팀이 실사 자료에서 권리 문제 하나를 표시했어요 — 옥상 임대차 관련이던데요. 그 메모 보셨어요? 어떻게 보세요?"
        },
        options: [
          { tone: "casual", en: "Yeah, saw it — it's basically a paperwork gap. Our counsel says we can clean it up with a side letter before closing.", ko: "네, 봤어요 — 거의 서류상 빈틈이에요. 법무팀 말로는 클로징 전에 부속 합의서로 정리할 수 있다고 하네요.", tip: "'side letter'는 본계약을 보완하는 부속 합의서예요." },
          { tone: "native", en: "We looked into it — the antenna lease just wasn't recorded. We're getting a consent and estoppel from the tenant, so it won't hold up closing.", ko: "확인해 봤는데요 — 안테나 임대차가 등기만 안 된 거였어요. 임차인 동의서와 권리 확인서를 받아서 클로징에는 문제없게 할게요.", tip: "'hold up'은 일정을 지연시키다, 'estoppel'은 권리 포기·확인서를 뜻해요." },
          { tone: "formal", en: "We have reviewed the note. The rooftop lease was simply not recorded; we are obtaining a tenant consent and estoppel certificate, which will resolve the matter before closing.", ko: "메모를 검토했습니다. 옥상 임대차가 등기되지 않았을 뿐입니다. 임차인 동의 및 권리 확인서를 받아 클로징 전에 해소하겠습니다.", tip: "'resolve the matter'는 사안을 정리·해소한다는 격식 표현이에요." }
        ]
      },
      {
        key: "exit_strategy",
        label: "엑시트 전략 (매각 vs 리츠 상장)",
        situation: "Alex asks about the long-term exit strategy: an outright sale in five years or listing the asset through a REIT.",
        opening: {
          en: "Looking down the road — assuming a five-year hold, what's the exit? Trade sale, or would you consider listing it in a REIT?",
          ko: "앞을 내다보자면 — 5년 보유를 가정했을 때 엑시트 플랜은 뭔가요? 매각인가요, 아니면 리츠 상장도 고려하시나요?"
        },
        options: [
          { tone: "casual", en: "Honestly, a trade sale is the easy path. A REIT listing only makes sense if the portfolio gets big enough.", ko: "솔직히 매각이 제일 쉬운 길이에요. 리츠 상장은 포트폴리오가 충분히 커져야 의미가 있죠.", tip: "'trade sale'는 전략적·재무적 투자자에게 통째로 파는 매각이에요." },
          { tone: "native", en: "We're open to both. If the portfolio hits a million square feet by then, a REIT listing gives us a cleaner valuation.", ko: "둘 다 열려 있어요. 그때까지 포트폴리오가 100만 제곱피트가 넘으면 리츠 상장이 밸류에이션에 더 유리하죠.", tip: "'hits ~'는 목표 수치에 도달한다는 실무 표현이에요." },
          { tone: "formal", en: "Both routes remain viable. A trade sale offers certainty, while a REIT listing would depend on reaching sufficient portfolio scale by year five.", ko: "두 경로 모두 가능합니다. 매각은 확실성을 주고, 리츠 상장은 5년 차까지 충분한 포트폴리오 규모에 도달하는지에 달려 있습니다.", tip: "'viable'은 실행 가능한, 'certainty'는 확실성이에요." }
        ]
      },
      {
        key: "capital_call",
        label: "추가 출자 · 브릿지 요청",
        situation: "You may need extra capital from Alex's fund for capex and leasing costs. Alex is skeptical and wants the size, timing and protection.",
        opening: {
          en: "I know this is never a fun call — you mentioned a possible top-up on the capex facility. Can we talk through the size and the timing?",
          ko: "이런 전화는 늘 부담스럽죠 — 케이펙스 자금 추가 출자 얘기를 꺼내셨잖아요. 규모와 시점을 좀 얘기해 볼까요?"
        },
        options: [
          { tone: "casual", en: "It's about five billion won, mostly for lobby renovation. We'd draw it next quarter and pay it back from leasing income.", ko: "약 50억 원이고 대부분 로비 리모델링에 들어가요. 다음 분기에 인출하고 임대 수입으로 갚을 계획이에요.", tip: "'draw'는 대출·출자금을 실제로 인출한다는 뜻이에요." },
          { tone: "native", en: "Roughly five billion won, drawn next quarter and repaid from the leasing cash flow. We can also cap it with a preferred return if that helps.", ko: "대략 50억 원이고 다음 분기에 인출해 임대 현금흐름으로 상환할게요. 필요하시면 우선수익권으로 상한을 걸 수도 있어요.", tip: "'preferred return'은 우선수익(배당) 구조를 말해요." },
          { tone: "formal", en: "The request is approximately KRW 5 billion for the lobby renovation, to be drawn next quarter and repaid from leasing cash flow. We are open to structuring it with a preferred return.", ko: "요청 금액은 로비 리모델링을 위한 약 50억 원이며, 다음 분기에 인출해 임대 현금흐름으로 상환할 예정입니다. 우선수익 구조로 설계하는 것도 가능합니다.", tip: "'to be drawn'은 인출 예정이라는 격식 수동 표현이에요." }
        ]
      }
    ],
    partner: "Alex (VP, Singapore LP)",
    partnerShort: "Alex",
    opening: {
      en: "Thanks for making time today. Before we open the deck — how's the Seoul office market holding up this quarter?",
      ko: "오늘 시간 내 주셔서 감사합니다. 자료를 열기 전에, 이번 분기 서울 오피스 시장은 어떤가요?"
    },
    turns: [
      {
        options: [
          {
            tone: "casual",
            en: "Pretty solid, honestly. Prime offices are still super tight and rents keep climbing.",
            ko: "솔직히 꽤 탄탄해요. 프라임 오피스는 여전히 매물이 거의 없고 임대료는 계속 오르고 있어요.",
            tip: "'super tight'는 공실이 거의 없이 매물이 귀하다는 구어 표현이에요."
          },
          {
            tone: "native",
            en: "It's been surprisingly resilient. Vacancy in the core submarkets has barely moved.",
            ko: "의외로 잘 버티고 있어요. 핵심 권역 공실률은 거의 움직이지 않았어요.",
            tip: "'resilient'(잘 버티는) + 'core submarkets'는 투자 미팅에서 자주 쓰는 조합이에요."
          },
          {
            tone: "formal",
            en: "Fundamentals remain stable, with core CBD and GBD assets holding strong occupancy.",
            ko: "펀더멘털은 안정적이며, 도심(CBD)과 강남(GBD) 핵심 자산이 높은 임대율을 유지하고 있습니다.",
            tip: "'Fundamentals remain stable'은 시황을 묵직하게 여는 공식 멘트예요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Fair point. We can easily run a downside case at 5.25% right now.",
            ko: "맞는 말이에요. 지금 바로 5.25%로 보수적 케이스를 돌려 볼 수 있어요.",
            tip: "'Fair point'는 상대 반론을 쿨하게 인정하며 분위기를 부드럽게 만들어요."
          },
          {
            tone: "native",
            en: "Totally hear you. Rate cuts are baked into that number, but we stress-tested a +50 bps move.",
            ko: "충분히 공감해요. 금리 인하를 가정에 반영한 숫자지만 +50bp 스트레스 테스트도 돌렸어요.",
            tip: "'baked in'은 이미 가정에 반영돼 있다는 뜻의 딜 실무 표현이에요."
          },
          {
            tone: "formal",
            en: "We included a sensitivity table up to 5.50%, and DSCR remains above 1.25x throughout.",
            ko: "최대 5.50%까지 민감도 분석표를 넣었고, 전 기간 DSCR이 1.25배 이상 유지됩니다.",
            tip: "숫자로 방어할 때 'remains above ~ throughout'가 가장 깔끔해요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "We're extending the loan now while we still can. If rates drop, we'll lock in even cheaper.",
            ko: "지금 될 때 대출 기간을 늘려 둘 거예요. 금리가 내리면 더 싸게 고정하면 되죠.",
            tip: "'while we still can'은 기회가 있을 때 미리 해 둔다는 자연스러운 뉘앙스예요."
          },
          {
            tone: "native",
            en: "We're negotiating a two-year extension now, plus a rate cap that limits our exposure to 5.75%.",
            ko: "지금 2년 연장을 협상 중이고, 노출을 5.75%로 막아 주는 금리 상한(rate cap)도 붙일 계획이에요.",
            tip: "'rate cap'은 금리 상승 위험을 막는 헤지 수단이에요."
          },
          {
            tone: "formal",
            en: "We are pursuing a two-year extension and a rate cap, which caps our refinancing exposure at 5.75%.",
            ko: "2년 연장과 금리 상한(rate cap)을 추진 중이며, 이를 통해 리파이낸싱 노출을 5.75%로 제한합니다.",
            tip: "'limits our exposure to ~'는 리스크 한도를 말할 때 격식 있는 표현이에요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "If legal plays ball, we could wrap this up in about four weeks.",
            ko: "법무만 잘 따라와 주면 4주 안에 마무리할 수 있어요.",
            tip: "'play ball'은 협조적으로 잘 따라준다는 비즈니스 관용구예요."
          },
          {
            tone: "native",
            en: "We can run due diligence and the SPA markup in parallel and target the end of next month.",
            ko: "실사와 SPA 수정을 병렬로 돌려서 다음 달 말을 목표로 할 수 있어요.",
            tip: "'in parallel(병렬로)'은 딜 속도를 높일 때 원어민이 자주 쓰는 말이에요."
          },
          {
            tone: "formal",
            en: "I will circulate a revised timeline with key milestones by tomorrow morning KST.",
            ko: "주요 마일스톤을 담은 수정 일정표를 내일 오전(한국시간)까지 공유드리겠습니다.",
            tip: "해외 파트너에겐 'KST'처럼 시간대를 붙이면 신뢰감이 올라가요."
          }
        ]
      }
    ],
    replies: [
      {
        casual: {
          en: "Ha, 'pretty solid' — I like that. Tight is right; our comps show the same. Now, your model has a 4.75% exit cap. Honestly, that feels a little aggressive given where funding costs sit.",
          ko: "하, '꽤 탄탄하다' 좋네요. 맞아요, 저희 비교 사례도 비슷해요. 그런데 모델에 엑시트 캡레이트가 4.75%로 잡혀 있는데, 지금 조달 금리를 보면 조금 공격적으로 느껴집니다."
        },
        native: {
          en: "'Resilient' is the right word — our regional comps agree. That said, your model assumes a 4.75% exit cap. Honestly, that feels a bit aggressive given where funding costs sit.",
          ko: "'잘 버틴다'는 표현이 딱 맞네요. 저희 지역 비교 자료도 같아요. 다만 모델에 엑시트 캡레이트가 4.75%로 잡혀 있는데, 지금 조달 금리를 보면 조금 공격적으로 보입니다."
        },
        formal: {
          en: "Good to hear — that matches our own underwriting. One concern, though: your model assumes a 4.75% exit cap. Given where funding costs sit, that looks somewhat aggressive.",
          ko: "다행이네요, 저희 심사 가정과도 맞습니다. 다만 한 가지 우려는, 모델의 엑시트 캡레이트가 4.75%라는 점입니다. 현재 조달 금리를 보면 다소 공격적으로 보입니다."
        }
      },
      {
        casual: {
          en: "Good, that's what I wanted to hear. One more thing — what's your plan for refinancing risk in year three? The loan matures right when rates might still be high.",
          ko: "좋아요, 그 얘기를 듣고 싶었어요. 하나만 더 — 3년 차 리파이낸싱 리스크는 어떻게 보세요? 대출 만기가 금리가 아직 높을 때 오잖아요."
        },
        native: {
          en: "That's reassuring. Let's dig into refinancing, though — the loan matures in year three, right when rates may still be elevated. How do you plan to handle that?",
          ko: "안심이 되네요. 그런데 리파이낸싱을 좀 더 보죠 — 3년 차에 대출이 만기되는데 그때도 금리가 높을 수 있잖아요. 어떻게 대응하실 건가요?"
        },
        formal: {
          en: "Thank you — that addresses my underwriting concern. Moving on: how does the model handle refinancing risk when the loan matures in year three?",
          ko: "감사합니다, 저희 심사 우려는 해소됐습니다. 다음으로, 3년 차 대출 만기 때의 리파이낸싱 리스크는 모델에서 어떻게 다루고 계신가요?"
        }
      },
      {
        casual: {
          en: "Smart move. Okay, let's say the IC signs off next week — how fast can we get to closing?",
          ko: "현명한 선택이네요. 좋아요, 다음 주에 투자심의위원회가 승인한다고 치죠 — 클로징까지 얼마나 걸릴까요?"
        },
        native: {
          en: "Nice — locking in protection early is smart. Say the IC approves next week: what's the fastest path to closing?",
          ko: "좋아요, 미리 안전장치를 걸어 두는 건 현명하죠. 투심위가 다음 주에 승인한다고 하면, 클로징까지 가장 빠른 길은 뭐죠?"
        },
        formal: {
          en: "That's a prudent structure. Assuming the IC approves next week, what is the fastest path to closing?",
          ko: "신중한 구조네요. 다음 주 투심위 승인을 가정하면, 클로징까지 가장 빠른 일정은 어떻게 되나요?"
        }
      },
      {
        casual: {
          en: "Four weeks — love it. I'll loop in our counsel tonight. And hey, got time for a quick coffee downstairs before you head out?",
          ko: "4주라니 좋네요. 오늘 밤에 저희 법무에 공유할게요. 그런데 나가시기 전에 아래층에서 커피 한잔하실 시간 있으세요?"
        },
        native: {
          en: "Parallel tracking — that's the way to do it. Send over the timeline and I'll line up our counsel. Coffee downstairs before you go?",
          ko: "병렬로 돌리는 게 정석이죠. 일정표 보내 주시면 저희 법무도 맞춰 둘게요. 가시기 전에 아래층에서 커피 한잔하실래요?"
        },
        formal: {
          en: "That works well on our side. I'll look out for the timeline tomorrow. Would you have a few minutes for a coffee before you head out?",
          ko: "저희 쪽도 괜찮습니다. 내일 일정표 기다리겠습니다. 나가시기 전에 커피 한잔하실 시간 있으세요?"
        }
      }
    ]
  },
  {
    id: "golf",
    emoji: "⛳",
    image: "assets/scenes/golf.jpg",
    title: "골프 라운딩",
    tag: "취미 · 스몰토크",
    desc: "티박스 스몰톡, 클럽 선택, 퍼트 아쉬움, 라운딩 뒤 한잔까지!",
    classicLabel: "드라이브 티샷 스몰토크",
    subTopics: [
      {
        key: "first_tee_bet",
        label: "첫 티샷 전 인사 · 내기 정하기",
        situation: "At the first tee before the round, Chris greets you, chats about the weather and asks whether you're playing a friendly dollar-a-hole match or just for fun today.",
        opening: {
          en: "Morning! Perfect weather for it. Before we tee off — are we doing our usual dollar-a-hole, or just playing for pride today?",
          ko: "좋은 아침이에요! 이 날씨에 골프라니 딱이죠. 티오프 전에 — 평소처럼 홀당 1달러 내기 할까요, 아니면 오늘은 자존심만 걸까요?"
        },
        options: [
          { tone: "casual", en: "Let's keep it fun — a dollar a hole, and loser buys the drinks. Deal?", ko: "재밌게 가죠 — 홀당 1달러, 지는 사람이 술 사기. 어때요?", tip: "'loser buys the drinks'는 지는 사람이 한잔 산다는 가벼운 내기 표현이에요." },
          { tone: "native", en: "Pride only for me today — I'm working on my swing, not my wallet. But I'll take that bet next week.", ko: "오늘은 자존심만 걸래요 — 지갑 말고 스윙에 집중하려고요. 대신 다음 주에 그 내기 받을게요.", tip: "'not my wallet'처럼 대조로 가볍게 농담하는 표현이에요." },
          { tone: "formal", en: "I'd suggest a friendly wager — one dollar per hole, with the loser buying drinks at the clubhouse. Would you agree?", ko: "가벼운 내기를 제안해 봅니다 — 홀당 1달러, 지는 사람이 클럽하우스에서 한잔 사는 걸로요. 괜찮으시죠?", tip: "'wager'는 내기, 'Would you agree?'는 정중한 제안 확인이에요." }
        ]
      },
      {
        key: "hazard_rule",
        label: "해저드 룰 · 드롭 위치 다툼",
        situation: "A ball went into the red penalty area. Chris wants to make sure you drop in the right place and count the penalty strokes correctly.",
        opening: {
          en: "Hold on — that went into the red stakes, right? Where exactly are you dropping? I want to make sure we play it by the rules.",
          ko: "잠깐만요 — 방금 공이 레드 스테이크(페널티 구역)로 들어갔죠? 어디에 드롭하실 건데요? 룰대로 치는지 확인하고 싶어서요."
        },
        options: [
          { tone: "casual", en: "Relax, it's a one-stroke penalty — I'm dropping right here by the line of entry.", ko: "진정하세요, 1벌타예요 — 입수 지점 기준으로 여기서 드롭할게요.", tip: "'line of entry'는 공이 경계를 넘어간 지점을 뜻해요." },
          { tone: "native", en: "It crossed the red line, so I get one penalty stroke and can drop anywhere behind the entry point, right? Come check it with me.", ko: "레드 라인을 넘었으니까 1벌타 받고 입수 지점 뒤에 드롭할 수 있죠? 같이 와서 봐 주세요.", tip: "'penalty stroke'는 벌타, 'behind the entry point'는 입수 지점 뒤예요." },
          { tone: "formal", en: "Under the red penalty area rule, it's a one-stroke penalty and I may take relief behind the point of entry. Would you like to verify the drop?", ko: "레드 페널티 구역 규정상 1벌타이고 입수 지점 뒤로 구제를 받을 수 있습니다. 드롭 지점을 같이 확인하시겠어요?", tip: "'take relief'는 룰에 따라 구제(드롭)를 받는다는 골프 용어예요." }
        ]
      },
      {
        key: "swing_tip",
        label: "스윙 교정 조언에 반응하기",
        situation: "Chris noticed your swing looks a bit off and offers a quick tip from his pro about sliding off the ball.",
        opening: {
          en: "Hey, I couldn't help but notice you're sliding off the ball a bit. Mind if I share one quick tip my pro gave me?",
          ko: "저기요, 방금 공을 치실 때 몸이 살짝 옆으로 미끄러지시는 게 보여서요. 제가 프로한테 들은 팁 하나만 살짝 공유해도 될까요?"
        },
        options: [
          { tone: "casual", en: "Sure, hit me — I'll try anything if it stops this slice.", ko: "그럼요, 말해 보세요 — 이 슬라이스만 멈춘다면 뭐든 해 볼게요.", tip: "'hit me'는 '말해 보세요, 얼마든지'라는 가벼운 표현이에요." },
          { tone: "native", en: "Please do — I've been fighting that slide all season. What did your pro say?", ko: "부탁해요 — 시즌 내내 그 미끄러짐이랑 씨름 중이거든요. 프로가 뭐라고 하던가요?", tip: "'fight something'은 문제와 계속 씨름한다는 뜻이에요." },
          { tone: "formal", en: "I'd appreciate it. I've been working on it, so any advice would be welcome.", ko: "감사합니다. 계속 고치려고 노력 중이라 어떤 조언이든 환영이에요.", tip: "'I'd appreciate it'은 조언을 정중하게 받아들이는 표현이에요." }
        ]
      },
      {
        key: "new_driver",
        label: "새 드라이버 · 장비 이야기",
        situation: "Chris is excited about a new driver he got fitted for and asks what equipment you're playing these days.",
        opening: {
          en: "Check out this new driver — I finally got fitted last week. What are you playing these days?",
          ko: "이 새 드라이버 좀 보세요 — 지난주에 드디어 피팅을 받았어요. 요즘은 어떤 장비 쓰세요?"
        },
        options: [
          { tone: "casual", en: "Still rocking the old one! I keep telling myself it's the swing, not the club.", ko: "아직 옛날 거 그대로 써요! 문제는 클럽이 아니라 스윙이라고 계속 자기암시 중이죠.", tip: "'keep telling myself'는 스스로를 달랜다는 뜻이에요." },
          { tone: "native", en: "Nice! I got fitted for the same brand last year — added about ten yards, though it's probably the shaft more than the head.", ko: "좋네요! 저도 작년에 같은 브랜드로 피팅 받았는데 — 10야드 정도 늘었어요. 헤드보다 샤프트 덕이 크겠지만요.", tip: "'shaft'는 클럽 샤프트, 'added ~ yards'는 비거리가 늘었다는 표현이에요." },
          { tone: "formal", en: "That's a fine club. I'm still playing last year's model; it suits my game well enough for now.", ko: "좋은 클럽이네요. 저는 작년 모델을 계속 쓰고 있습니다. 아직은 제 스윙에 충분히 잘 맞아서요.", tip: "'suits my game'은 내 플레이 스타일에 맞는다는 골프 표현이에요." }
        ]
      },
      {
        key: "lost_ball",
        label: "러프에서 공 찾기 · 드롭 판단",
        situation: "A tee shot disappeared into the trees. Chris helps you search for the ball while the group behind is waiting on the tee.",
        opening: {
          en: "I'll be honest, I have no idea where that went — I heard it hit a tree. Help me look for a minute, or should we just take a drop?",
          ko: "솔직히 어디로 갔는지 모르겠어요 — 나무에 맞는 소리는 들었는데요. 1분만 같이 찾아볼까요, 아니면 그냥 드롭하고 넘어갈까요?"
        },
        options: [
          { tone: "casual", en: "Let's look for a quick minute — if we don't find it, take the drop and we move on.", ko: "잠깐 1분만 찾아보죠 — 못 찾으면 드롭하고 넘어가요.", tip: "'move on'은 다음으로 넘어가자는 가벼운 표현이에요." },
          { tone: "native", en: "Let's give it a minute — the group behind is still on the tee, so we've got time. If it's gone, it's a lost-ball drop.", ko: "1분쯤 찾아보죠 — 뒤 팀도 아직 티박스에 있으니 시간은 있어요. 없으면 분실구 드롭으로 가요.", tip: "'lost-ball drop'은 분실구 처리 드롭이에요." },
          { tone: "formal", en: "Let's take a minute to search; if it can't be found, we'll proceed with the penalty drop under the lost ball rule.", ko: "1분간 찾아보시죠. 찾지 못하면 분실구 규정에 따라 벌타 드롭으로 진행하겠습니다.", tip: "'proceed with'는 절차를 진행한다는 격식 표현이에요." }
        ]
      },
      {
        key: "work_smalltalk",
        label: "업무·부동산 이야기로 전환",
        situation: "Chris is curious about what you do for work and mentions someone said you're in real estate finance. Networking small talk on the course.",
        opening: {
          en: "So what do you do when you're not on the course? Someone said something about real estate — is that right?",
          ko: "골프장 아닐 때는 무슨 일 하세요? 부동산 쪽이라고 들은 것 같은데 — 맞나요?"
        },
        options: [
          { tone: "casual", en: "Yeah, I work in real estate finance — mostly office and logistics deals. Nothing as stressful as my putting, though.", ko: "네, 부동산금융 쪽에서 일해요 — 주로 오피스랑 물류 딜을 봐요. 그래도 퍼트만큼 스트레스 받지는 않아요.", tip: "'nothing as ~ as'로 직업 이야기를 유머로 마무리하는 표현이에요." },
          { tone: "native", en: "I'm in real estate finance — debt and equity for commercial properties. Busy market, but I can't complain.", ko: "부동산금융 일을 해요 — 상업용 부동산의 대출·투자 쪽이요. 시장이 바쁘지만 불평할 처지는 아니죠.", tip: "'can't complain'은 '그럭저럭 잘 지낸다'는 담담한 표현이에요." },
          { tone: "formal", en: "I work in real estate finance, covering commercial debt and equity. It's been a demanding market, but a rewarding one.", ko: "부동산금융 분야에서 상업용 부동산의 대출과 투자를 담당하고 있습니다. 까다로운 시장이지만 보람도 있습니다.", tip: "'covering ~'은 담당 분야를 격식 있게 소개하는 표현이에요." }
        ]
      },
      {
        key: "clubhouse_after",
        label: "라운딩 후 클럽하우스 뒤풀이",
        situation: "The round is over. Chris suggests grabbing dinner and a drink at the clubhouse before the crowd arrives.",
        opening: {
          en: "That was a great round. I'm starving — the clubhouse does a decent brisket. Want to grab a table before the crowd hits?",
          ko: "좋은 라운딩이었어요. 배가 너무 고파요 — 클럽하우스 브리스킷이 꽤 괜찮거든요. 사람 몰리기 전에 자리 잡을까요?"
        },
        options: [
          { tone: "casual", en: "I'm in — let's grab a table by the window. First round's on me.", ko: "좋아요 — 창가 자리로 잡죠. 첫 잔은 제가 살게요.", tip: "'I'm in'은 '나도 끼울게'라는 가장 짧은 동참 표현이에요." },
          { tone: "native", en: "Sounds great — I'll get the first round, you get the brisket. Let's see if they've got that local ale on tap.", ko: "좋죠 — 첫 잔은 제가, 브리스킷은 크리스가요. 현지 에일이 생맥으로 있는지 봐야겠네요.", tip: "'on tap'은 생맥주로 판매한다는 뜻이에요." },
          { tone: "formal", en: "I'd be glad to join you. Please allow me to get the first round, and I'd love to hear more about your club.", ko: "기꺼이 함께하겠습니다. 첫 잔은 제가 사겠습니다. 그리고 이 클럽 이야기도 더 듣고 싶네요.", tip: "'allow me to ~'는 격식 있게 호의를 먼저 내미는 표현이에요." }
        ]
      }
    ],
    partner: "Chris (Playing Partner)",
    partnerShort: "Chris",
    opening: {
      en: "Whoa, you smoked that drive! What's your ball speed normally?",
      ko: "와, 드라이버 제대로 때리셨는데요! 평소 볼스피드가 얼마나 나오세요?"
    },
    turns: [
      {
        options: [
          {
            tone: "casual",
            en: "Haha thanks! Usually around 70 meters per second when I catch it clean.",
            ko: "하하 감사해요! 정타로 맞으면 보통 초속 70미터 정도 나와요.",
            tip: "'catch it clean'은 정타로 깔끔하게 맞았다는 골프 표현이에요."
          },
          {
            tone: "native",
            en: "Appreciate it! I'm hovering around 155 mph — just trying to keep it in the fairway.",
            ko: "고마워요! 155마일 정도 나오는데, 그냥 페어웨이만 지키려고 해요.",
            tip: "미국 골퍼와는 m/s보다 mph로 말하면 바로 알아들어요(70 m/s ≈ 156 mph)."
          },
          {
            tone: "formal",
            en: "Thank you — I got a lucky bounce there. Let's see how you strike yours!",
            ko: "감사합니다, 운 좋게 굴러갔어요. 이제 치시는 것도 기대하겠습니다!",
            tip: "겸손하게 공을 상대에게 넘길 때 좋은 매너 멘트예요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Going smooth 6 — I'd rather be a little long than dump it in the water.",
            ko: "부드럽게 6번이요. 물에 빠뜨리느니 살짝 길게 치는 게 나아요.",
            tip: "'smooth 6'은 힘 빼고 부드럽게 6번 아이언을 친다는 짧은 표현이에요."
          },
          {
            tone: "native",
            en: "I'm clubbing up to a 6 and choking down an inch to keep it under the wind.",
            ko: "6번으로 올려 잡고 한 인치 짧게 쥐어 바람 아래로 낮게 보낼게요.",
            tip: "'choke down'은 그립을 짧게 잡는 것, 필드에서 정말 자주 쓰는 말이에요."
          },
          {
            tone: "formal",
            en: "With the headwind, a controlled 6-iron feels like the safer percentage play.",
            ko: "맞바람을 고려하면 컨트롤한 6번 아이언이 확률상 더 안전해 보입니다.",
            tip: "'percentage play'는 무리하지 않는 확률 높은 선택을 뜻해요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Story of my life! I swear the hole shrunk a size.",
            ko: "내 인생이 다 이렇죠 뭐! 홀컵이 한 치수 줄어든 것 같아요.",
            tip: "아쉬운 순간 웃어넘기는 최고의 유머 한 마디, 'Story of my life!'"
          },
          {
            tone: "native",
            en: "Tough break — speed was dead on, I just misread the last foot.",
            ko: "아쉽네요 — 거리는 딱 맞았는데 마지막 한 뼘을 잘못 봤어요.",
            tip: "'dead on'은 완벽하게 정확하다는 뜻이에요."
          },
          {
            tone: "formal",
            en: "That's golf. I'll gladly tap in for par and move on to the next tee.",
            ko: "이게 골프죠. 기분 좋게 파 퍼트 마무리하고 다음 홀로 가겠습니다.",
            tip: "'tap in for par'는 짧은 퍼트로 파를 마무리한다는 뜻이에요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Count me in! A cold beer sounds amazing right now.",
            ko: "저도 끼워 주세요! 지금 시원한 맥주 생각이 간절해요.",
            tip: "'Count me in!'은 어디서든 가장 경쾌한 '저도 할래요!'예요."
          },
          {
            tone: "native",
            en: "You've got yourself a deal — I'll get the next one!",
            ko: "좋죠, 그렇게 하죠 — 다음 잔은 제가 살게요!",
            tip: "첫 잔 제안에는 'I'll get the next one'으로 받아치면 딱 좋아요."
          },
          {
            tone: "formal",
            en: "I'd love to join, and thank you for the generous offer.",
            ko: "기꺼이 함께하겠습니다. 먼저 제안해 주셔서 감사합니다.",
            tip: "윗사람·거래처 동반자에게 호의를 받을 때 깔끔한 답이에요."
          }
        ]
      }
    ],
    replies: [
      {
        casual: {
          en: "70 meters a second?! No wonder it cleared the bunker by a mile. Alright, wind's picking up here — you going with a 7-iron or clubbing up?",
          ko: "초속 70미터라고요?! 벙커를 그렇게 넘긴 게 이해되네요. 자, 여기 바람이 좀 부는데 — 7번 아이언 치실 건가요, 클럽을 올려 잡으실 건가요?"
        },
        native: {
          en: "155 mph, huh? That explains a lot. Wind's picking up a bit — are you going with the 7-iron or clubbing up?",
          ko: "155마일이라니, 설명이 되네요. 바람이 좀 부는데 — 7번 아이언으로 가시나요, 클럽을 올리시나요?"
        },
        formal: {
          en: "Lucky or not, that was a great strike. The wind has picked up a little. Will you stick with the 7-iron or take one more club?",
          ko: "운이었든 아니든 좋은 샷이었어요. 바람이 조금 불기 시작했네요. 7번 아이언을 그대로 쓰실 건가요, 한 클럽 더 잡으실 건가요?"
        }
      },
      {
        casual: {
          en: "Good call — that front pin looks sneaky with the hazard right there. ... Ooh, that lipped out! Brutal break on that green.",
          ko: "잘 골랐어요, 앞 핀은 해저드가 바로 있어서 은근 까다롭죠. ... 어휴, 컵 돌고 나왔네요! 그린 라이 진짜 까다롭네요."
        },
        native: {
          en: "Smart — keep it under the wind. ... Oh, lipped out! Brutal break on that green.",
          ko: "현명하네요, 바람 아래로 낮게. ... 아, 컵 돌고 나왔네요! 이 그린 라이 너무하네요."
        },
        formal: {
          en: "That's the percentage play, for sure. ... Ooh, lipped out. That green has a brutal break.",
          ko: "확실히 안전한 선택이었죠. ... 어휴, 컵 돌고 나왔습니다. 그린 라이가 정말 까다롭네요."
        }
      },
      {
        casual: {
          en: "Haha, 'story of my life' — same here! You're rolling it well, though. Fun round so far. Drinks at the clubhouse after 18? First round's on me.",
          ko: "하하, '내 인생이 다 이렇다' — 저도 그래요! 그래도 퍼트 감이 좋으시네요. 지금까지 재밌는 라운딩이에요. 18홀 끝나고 클럽하우스에서 한잔할까요? 첫 잔은 제가 살게요."
        },
        native: {
          en: "Tough break, but your speed really was dead on. You'll drop the next one. Hey — drinks at the clubhouse after the round? First one's on me.",
          ko: "아쉽지만 거리는 정말 정확했어요. 다음 건 들어갈 거예요. 저기, 라운딩 끝나고 클럽하우스에서 한잔 어때요? 첫 잔은 제가 살게요."
        },
        formal: {
          en: "That's a great attitude — a solid par either way. Say, how about drinks at the clubhouse after the round? The first round is on me.",
          ko: "태도가 참 좋으시네요, 어쨌든 잘 마무리한 파니까요. 라운딩 후에 클럽하우스에서 한잔 어떠세요? 첫 잔은 제가 사겠습니다."
        }
      },
      {
        casual: {
          en: "Deal! Let's grab a patio table before it fills up. Great playing with you today.",
          ko: "좋아요! 자리 차기 전에 테라스 테이블부터 잡죠. 오늘 함께 쳐서 정말 즐거웠어요."
        },
        native: {
          en: "Sounds fair. Cheers to a rematch next month too!",
          ko: "공평하네요. 다음 달 리매치에도 건배하죠!"
        },
        formal: {
          en: "My pleasure — I truly enjoyed playing with you today. See you at the clubhouse.",
          ko: "천만에요, 오늘 함께 라운딩해서 정말 즐거웠습니다. 클럽하우스에서 뵙죠."
        }
      }
    ]
  },
  {
    id: "travel",
    emoji: "🍷",
    image: "assets/scenes/travel.jpg",
    title: "여행 & 바",
    tag: "호텔 · 와인",
    desc: "호텔 체크인 업그레이드부터 바에서 와인 고르고 수다 떨기까지!",
    classicLabel: "호텔 체크인 업그레이드 · 쉬라즈",
    subTopics: [
      {
        key: "late_checkin",
        label: "늦은 밤 체크인 · 객실 문제",
        situation: "You arrive after a delayed red-eye flight. Maya is at the front desk and sees you look exhausted; there's a problem with the room you booked.",
        opening: {
          en: "Oh, you look exhausted — was your flight delayed? Let me see what I can do about your room tonight.",
          ko: "어머, 너무 피곤해 보이세요 — 비행기가 지연됐어요? 오늘 밤 묵으실 객실을 제가 어떻게든 해 드려 볼게요."
        },
        options: [
          { tone: "casual", en: "Yeah, three hours on the tarmac. Honestly, at this point I just need a bed and a shower.", ko: "네, 활주로에서 세 시간을 묶여 있었어요. 솔직히 지금은 침대랑 샤워만 있으면 돼요.", tip: "'on the tarmac'은 활주로에서 대기했다는 뜻이에요." },
          { tone: "native", en: "Seven hours in the air and a three-hour delay — I'm running on fumes. Whatever's available, I'll take it.", ko: "일곱 시간 비행에 세 시간 지연이었어요 — 기운이 다 빠졌어요. 가능한 방이면 뭐든 좋아요.", tip: "'running on fumes'는 기운이 거의 다 빠졌다는 구어 표현이에요." },
          { tone: "formal", en: "The flight was delayed by about three hours, so I'm rather worn out. I would be grateful for any quiet room you can offer.", ko: "항공편이 세 시간 정도 지연돼서 꽤 지쳤습니다. 조용한 객실이면 어디든 감사하겠습니다.", tip: "'worn out'은 지쳐서 기운이 없는 상태를 뜻해요." }
        ]
      },
      {
        key: "tasting_flight",
        label: "와인 테이스팅 플라이트 (3종 비교)",
        situation: "Maya offers you a wine tasting flight — a French Syrah, an Argentine Malbec and a Napa Cab — and asks where you'd like to start.",
        opening: {
          en: "Since you're in the mood for wine, how about a little tasting flight? A French Syrah, an Argentine Malbec, and a Napa Cab — where do we start?",
          ko: "와인 생각이 나신다니, 작은 테이스팅 플라이트(3종 시음) 어떠세요? 프랑스 쉬라즈, 아르헨티나 말벡, 나파 카버네 — 어디서부터 시작할까요?"
        },
        options: [
          { tone: "casual", en: "Start me with the Syrah — I'm a sucker for anything peppery and bold.", ko: "쉬라즈부터 주세요 — 후추 향 나고 묵직한 거라면 사족을 못 써요.", tip: "'be a sucker for'는 '~에 약하다, 사족을 못 쓴다'는 뜻이에요." },
          { tone: "native", en: "Let's go light to heavy — Malbec first, then the Syrah, and finish with the Cab. I want to see them side by side.", ko: "가벼운 것부터 진한 순서로 — 말벡 먼저, 그다음 쉬라즈, 나파 카버네로 마무리하죠. 나란히 비교해 보고 싶어요.", tip: "'side by side'는 나란히 비교한다는 뜻이에요." },
          { tone: "formal", en: "I'd prefer to begin with the Syrah. I'm curious to compare it with the Malbec in particular.", ko: "쉬라즈로 시작하고 싶습니다. 특히 말벡과 비교해 보는 게 궁금하네요.", tip: "'I'm curious to compare'는 시음을 격식 있게 표현하는 말이에요." }
        ]
      },
      {
        key: "happy_hour",
        label: "해피아워 · 첫 방문 인사",
        situation: "It's your first night at the hotel bar. Maya welcomes you, lets you know happy hour ends in ten minutes, and asks whether you've been to town before.",
        opening: {
          en: "You made it just in time — happy hour ends in ten minutes! Is this your first time in town, or have you been here before?",
          ko: "딱 제시간에 오셨네요 — 해피아워가 10분 뒤에 끝나요! 이 동네는 처음이세요, 아니면 전에 오신 적 있으세요?"
        },
        options: [
          { tone: "casual", en: "First time! What's the best thing on the happy hour menu?", ko: "처음이에요! 해피아워 메뉴 중에 뭐가 제일 맛있어요?", tip: "'What's the best thing on ~?'은 메뉴 추천을 묻는 가장 자연스러운 말이에요." },
          { tone: "native", en: "Second time actually — I loved it so much last year that I had to come back. What's new around here?", ko: "사실 두 번째예요 — 작년에 너무 좋아서 다시 왔어요. 요즘 동네에 새로 생긴 거 있어요?", tip: "'What's new around here?'는 현지인에게 근황을 묻는 스몰토크예요." },
          { tone: "formal", en: "It's my first visit. I'd appreciate any recommendations you have from the happy hour menu.", ko: "첫 방문입니다. 해피아워 메뉴 중 추천해 주실 것이 있으면 감사하겠습니다.", tip: "'recommendations you have'는 격식 있는 추천 요청이에요." }
        ]
      },
      {
        key: "dinner_booking",
        label: "현지인 추천 저녁 · 예약 부탁",
        situation: "Maya asks about dinner plans and offers to recommend a local restaurant the tourists never find — and to help you book a table.",
        opening: {
          en: "So, any plans for dinner? I know a few spots the tourists never find — want me to help you book one?",
          ko: "저녁 계획 있으세요? 관광객들은 잘 모르는 꿀맛집을 몇 군데 알아요 — 제가 예약 도와드릴까요?"
        },
        options: [
          { tone: "casual", en: "Oh, yes please! Surprise me — somewhere local with great seafood.", ko: "오, 네 좋아요! 아무 데나 추천해 주세요 — 해산물 잘하는 현지 맛집으로요.", tip: "'Surprise me'는 추천을 맡겨 버리는 가벼운 표현이에요." },
          { tone: "native", en: "That would be amazing — somewhere within walking distance, if possible. And could you ask for a table around seven?", ko: "정말 좋겠어요 — 가능하면 걸어갈 수 있는 거리면 좋겠고요. 7시쯤으로 자리 하나 부탁해도 될까요?", tip: "'within walking distance'는 걸어갈 수 있는 거리라는 뜻이에요." },
          { tone: "formal", en: "That's very kind of you. I'd prefer something local and quiet, ideally within walking distance. Would a table for two at seven be possible?", ko: "정말 친절하시네요. 현지인들이 가는 조용한 곳이면 좋겠고, 되도록 걸어갈 수 있는 거리면 좋겠습니다. 7시에 2인 자리 가능할까요?", tip: "'That's very kind of you'는 호의에 감사하는 격식 표현이에요." }
        ]
      },
      {
        key: "lost_luggage",
        label: "수하물 분실 · 호텔로 배송 요청",
        situation: "Your suitcase didn't arrive with you. At the hotel desk, Maya offers to coordinate with the airline to deliver it straight to your room.",
        opening: {
          en: "Your suitcase didn't make it? That's awful. Don't worry — give me the airline tag number and we'll have them deliver it straight to your room.",
          ko: "가방이 안 오셨어요? 큰일이네요. 걱정 마세요 — 항공사 수하물 번호만 주시면 객실로 바로 배송되게 해 드릴게요."
        },
        options: [
          { tone: "casual", en: "You're a lifesaver. Here's the tag — I'll need something to wear for tomorrow, though.", ko: "정말 살려 주셨어요. 여기 수하물 번호요 — 그런데 내일 입을 옷이 좀 필요하네요.", tip: "'You're a lifesaver'는 큰 도움을 받았을 때 쓰는 생생한 감사 표현이에요." },
          { tone: "native", en: "Thank you, that would take a huge weight off my shoulders. Here's the tag number — any chance the hotel shop stays open late for a change of clothes?", ko: "감사합니다, 정말 큰 짐을 덜어 주시네요. 여기 번호요 — 호텔 매점에서 갈아입을 옷을 늦게까지 파나요?", tip: "'take a weight off someone's shoulders'는 짐을 덜어 주다는 관용 표현이에요." },
          { tone: "formal", en: "Thank you — I'd be very grateful for your help. Here is the baggage tag number; could you also advise me on where to get a change of clothes tonight?", ko: "감사합니다 — 도움 주시면 정말 감사하겠습니다. 여기 수하물 번호입니다. 오늘 밤 갈아입을 옷을 어디서 구할 수 있을지도 알려 주시겠어요?", tip: "'advise me on'은 정보·조언을 정중히 묻는 표현이에요." }
        ]
      },
      {
        key: "check_dispute",
        label: "계산서 오류 · 팁 문화",
        situation: "Maya brings your check at the bar, but it has an extra glass of wine you didn't order. You also want to ask about tipping.",
        opening: {
          en: "Here's your check — hmm, wait, that doesn't look right. Did you order the second glass, or should I take it off?",
          ko: "계산서 나왔습니다 — 어, 잠깐만요, 이건 좀 이상한데요. 와인 한 잔을 더 주문하셨나요, 아니면 빼 드릴까요?"
        },
        options: [
          { tone: "casual", en: "No, I only had one — thanks for catching that. And what's the usual tip here?", ko: "아니요, 한 잔만 마셨어요 — 알아채 주셔서 고마워요. 그리고 여긴 팁 보통 얼마나 드려요?", tip: "'thanks for catching that'은 실수를 알아채 줘서 고맙다고 말하는 표현이에요." },
          { tone: "native", en: "I think that's someone else's glass — appreciate you double-checking. While you're at it, is service included in the bill?", ko: "그건 다른 분 잔 같아요 — 다시 확인해 주셔서 감사해요. 그런데 봉사료가 계산서에 포함돼 있나요?", tip: "'while you're at it'은 김에 하나 더 묻는다는 뜻이에요." },
          { tone: "formal", en: "I believe there's been a mix-up — I only ordered one glass. Could you please check the bill? Also, could you confirm whether service charge is included?", ko: "혹시 착오가 있는 것 같습니다 — 저는 한 잔만 주문했습니다. 계산서를 다시 확인해 주시겠어요? 봉사료가 포함되어 있는지도 알려 주시면 감사하겠습니다.", tip: "'mix-up'은 작은 착오·혼동을 정중하게 일컫는 말이에요." }
        ]
      },
      {
        key: "island_tour",
        label: "현지 투어 · 교통 조언",
        situation: "Maya asks about your plan for tomorrow and mentions a boat tour leaving at nine that sells out fast.",
        opening: {
          en: "Planning tomorrow yet? There's a boat tour leaving at nine — if you're interested, I can put your name down before it sells out.",
          ko: "내일 계획 세우셨어요? 9시에 출발하는 보트 투어가 있거든요 — 관심 있으시면 매진되기 전에 제가 이름 올려 드릴게요."
        },
        options: [
          { tone: "casual", en: "Ooh, count me in — how long does it take? I might have a tee time in the afternoon.", ko: "오, 저도 넣어 주세요 — 몇 시간 걸려요? 오후에 골프 티타임이 있을 수도 있어서요.", tip: "'count me in'은 가볍게 동참 의사를 밝히는 표현이에요." },
          { tone: "native", en: "That sounds fun — I'm in, as long as we're back by two. What should I bring?", ko: "재밌겠네요 — 두 시 전에만 돌아오면 참여할게요. 뭐 챙겨 가야 해요?", tip: "'as long as'는 ~이라는 조건만 충족되면 된다는 표현이에요." },
          { tone: "formal", en: "That sounds lovely. Could you tell me how long the tour runs? I may have a golf reservation in the afternoon.", ko: "좋네요. 투어가 얼마나 걸리는지 알려 주시겠어요? 오후에 골프 예약이 있을 수 있어서요.", tip: "'how long does it run'은 소요 시간을 격식 있게 묻는 표현이에요." }
        ]
      }
    ],
    partner: "Maya (Bartender / Host)",
    partnerShort: "Maya",
    opening: {
      en: "Welcome back! Checking in? Any chance you'd like a high-floor room with an ocean view?",
      ko: "다시 오신 걸 환영합니다! 체크인하시나요? 바다가 보이는 고층 객실로 드릴까요?"
    },
    turns: [
      {
        options: [
          {
            tone: "casual",
            en: "Yes, please! The higher the better — I love a good ocean view.",
            ko: "네, 좋아요! 높을수록 좋아요 — 바다 뷰를 정말 좋아하거든요.",
            tip: "'The higher the better'는 여행에서 가장 짧고 유용한 문장이에요."
          },
          {
            tone: "native",
            en: "That'd be awesome. Any complimentary upgrades open by chance?",
            ko: "그럼 너무 좋죠. 혹시 무료 업그레이드 가능한 방도 있을까요?",
            tip: "'by chance'를 붙이면 업그레이드 요청이 부담 없이 자연스러워져요."
          },
          {
            tone: "formal",
            en: "Yes, I would appreciate a quiet room on a higher floor if available.",
            ko: "네, 가능하시다면 조용한 고층 객실로 부탁드리겠습니다.",
            tip: "엘리베이터 옆을 피하고 싶을 때 'quiet room'을 꼭 붙이세요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Ooh, hit me with the Shiraz — I love something big and jammy.",
            ko: "오, 쉬라즈로 주세요 — 진하고 과실향이 풍부한 스타일을 좋아해요.",
            tip: "'jammy'는 과일 농축감이 진한 레드 와인을 가리키는 말이에요."
          },
          {
            tone: "native",
            en: "Could I try a quick taste of the Shiraz first before committing to a glass?",
            ko: "한 잔 주문하기 전에 쉬라즈를 한 모금만 먼저 테이스팅해 볼 수 있을까요?",
            tip: "와인 바에서는 시음 요청이 완전 매너예요. 'before committing'이 핵심이에요."
          },
          {
            tone: "formal",
            en: "I'd prefer the Shiraz, please. What would you recommend pairing with it?",
            ko: "쉬라즈로 부탁드립니다. 같이 곁들이기 좋은 안주도 추천해 주시겠어요?",
            tip: "'pairing with it'을 물으면 바텐더가 어울리는 메뉴를 술술 알려 줘요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Total escape mode! Needed a break from Seoul and staring at charts.",
            ko: "완전 도피 모드예요! 서울이랑 차트만 보는 일상에서 좀 벗어나야 했거든요.",
            tip: "'Total escape mode'는 휴가 기분을 한 번에 전하는 찰진 표현이에요."
          },
          {
            tone: "native",
            en: "Just recharging for a few days — sneaking in a round of golf tomorrow too.",
            ko: "며칠 재충전 중이에요 — 내일 골프도 한 라운드 슬쩍 끼워 넣었어요.",
            tip: "'sneak in ~'은 일정 사이에 슬쩍 끼워 넣어 즐긴다는 뜻이에요."
          },
          {
            tone: "formal",
            en: "A short personal trip to recharge. The atmosphere here is wonderful.",
            ko: "재충전을 위한 짧은 개인 여행입니다. 여기 분위기가 참 좋네요.",
            tip: "짧고 품위 있게 대화를 잇고 공간 칭찬까지 얹는 정석 멘트예요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Golf first, then beach to recover! Any local course you'd recommend?",
            ko: "골프 먼저, 그리고 회복하러 해변! 추천해 줄 만한 현지 코스 있어요?",
            tip: "'to recover'는 '회복하러'라는 자연스러운 구어 연결이에요."
          },
          {
            tone: "native",
            en: "Morning tee time, afternoon by the water — but first, what should I order to go with this Shiraz?",
            ko: "아침 티타임, 오후엔 물가에서 — 그보다 먼저, 이 쉬라즈랑 뭐를 주문하면 좋을까요?",
            tip: "'tee time'은 골프 예약 시간, 'by the water'는 물가라는 뜻이에요."
          },
          {
            tone: "formal",
            en: "A morning round of golf, followed by a quiet afternoon at the beach. Do you have any recommendations for dinner nearby?",
            ko: "오전 골프 라운딩 후 해변에서 조용한 오후를 보낼 예정입니다. 근처 저녁 식당으로 추천해 주실 곳이 있나요?",
            tip: "'followed by ~'로 일정 순서를 격식 있게 이어 말할 수 있어요."
          }
        ]
      }
    ],
    replies: [
      {
        casual: {
          en: "Got you covered — I put you on the 14th floor facing the bay. Enjoy! And when you're ready, come say hi at the bar — we just opened a bold Shiraz and a crisp Sauvignon Blanc.",
          ko: "준비해 드렸어요 — 베이가 보이는 14층으로 잡아 드렸어요. 즐기세요! 준비되시면 바에 들러 인사하세요 — 진한 쉬라즈랑 산뜻한 소비뇽 블랑을 방금 땄어요."
        },
        native: {
          en: "Let me check — actually, I can bump you up to a corner suite for free. And when you're ready, the bar has a bold Shiraz and a crisp Sauvignon Blanc open tonight.",
          ko: "확인해 볼게요 — 아, 코너 스위트로 무료 업그레이드해 드릴 수 있어요. 준비되시면 바에서는 오늘 밤 진한 쉬라즈와 산뜻한 소비뇽 블랑을 여는 중이에요."
        },
        formal: {
          en: "Of course — I've assigned a quiet corner room away from the elevator. Also, the bar is open this evening with a bold Shiraz and a crisp Sauvignon Blanc.",
          ko: "물론이죠 — 엘리베이터에서 떨어진 조용한 코너 객실로 배정해 드렸어요. 바에서는 오늘 저녁 진한 쉬라즈와 산뜻한 소비뇽 블랑을 준비하고 있습니다."
        }
      },
      {
        casual: {
          en: "Jammy — I like your style. I'm pouring you a big glass of the Shiraz. You seem to know your wine! Are you traveling for work or just unwinding?",
          ko: "과실향 좋아하시는군요, 마음에 들어요. 쉬라즈 한 잔 넉넉히 따라 드릴게요. 와인 좀 아시는 것 같네요! 출장으로 오셨어요, 아니면 그냥 쉬러?"
        },
        native: {
          en: "Absolutely — taste first, commit later. Here's a splash of the Shiraz. You seem to know your wine! Traveling for work or just unwinding?",
          ko: "물론이죠 — 먼저 맛보고 정하세요. 쉬라즈 한 모금 드릴게요. 와인 좀 아시는 것 같네요! 출장으로 오셨어요, 아니면 그냥 쉬러?"
        },
        formal: {
          en: "Excellent choice — the Shiraz pairs beautifully with our truffle flatbread or ribeye skewers. You seem to know your wine. Are you traveling for work or just unwinding?",
          ko: "좋은 선택이에요 — 쉬라즈는 트러플 플랫브레드나 립아이 꼬치와 잘 어울립니다. 와인을 잘 아시네요. 출장으로 오셨어요, 아니면 그냥 쉬러?"
        }
      },
      {
        casual: {
          en: "Haha, no charts allowed at this bar! Good for you. So what's the plan for tomorrow — beach first or golf first?",
          ko: "하하, 이 바에서는 차트 금지예요! 잘하셨어요. 내일 계획은 뭐예요 — 해변이 먼저예요, 골프가 먼저예요?"
        },
        native: {
          en: "Sounds like the ideal getaway — and the weather's supposed to be flawless tomorrow. Beach first or golf first?",
          ko: "완벽한 휴양이겠네요 — 내일 날씨도 완벽할 예정이래요. 해변이 먼저예요, 골프가 먼저예요?"
        },
        formal: {
          en: "Thank you — I'm glad you're enjoying it. May I ask what's on the plan for tomorrow: the beach or a round of golf?",
          ko: "감사합니다, 마음에 드신다니 기뻐요. 내일 계획이 어떻게 되시나요? 해변인가요, 골프 라운딩인가요?"
        }
      },
      {
        casual: {
          en: "Oh, tons — I'll write down two courses and a beach spot for you. And for the Shiraz, try the ribeye skewers. Enjoy, and come back and tell me how it went!",
          ko: "많죠 — 코스 두 곳이랑 해변 명소 적어 드릴게요. 그리고 쉬라즈엔 립아이 꼬치를 추천해요. 즐기시고, 어땠는지 들르셔서 알려 주세요!"
        },
        native: {
          en: "Good question — I'd start with the truffle flatbread, it's made for that Shiraz. And here's a tip: book the early tee time, it gets crowded by nine.",
          ko: "좋은 질문이에요 — 트러플 플랫브레드부터 추천해요, 그 쉬라즈랑 딱이거든요. 그리고 팁 하나: 티타임은 일찍 잡으세요, 9시 넘으면 붐벼요."
        },
        formal: {
          en: "Certainly — I'll make a short list of nearby restaurants and a golf course worth playing. Shall I also save you a table here for tomorrow evening?",
          ko: "물론이죠 — 근처 식당과 가 볼 만한 골프 코스를 짧게 적어 드리겠습니다. 내일 저녁에 여기 자리도 하나 잡아 드릴까요?"
        }
      }
    ]
  },
  {
    id: "date",
    emoji: "💕",
    image: "assets/scenes/date.jpg",
    title: "데이트 · 연인 일상",
    tag: "연애 · 일상",
    desc: "금요일 저녁 약속부터 디저트 산책, 장난스러운 티키타카, 집 앞 배웅 인사까지 — 연인과의 자연스러운 일상 대화.",
    classicLabel: "금요일 저녁 데이트 약속",
    subTopics: [
      {
        key: "cook_at_home",
        label: "집에서 같이 요리하기",
        situation: "Emma suggests cooking at home instead of going out tonight and asks what you're in the mood for.",
        opening: {
          en: "Hey, I was thinking — how about we cook at home tonight instead of going out? What are you in the mood for?",
          ko: "자기야, 생각해 봤는데 — 오늘 나가는 대신 집에서 같이 요리 어때? 뭐가 먹고 싶어?"
        },
        options: [
          { tone: "casual", en: "Ooh, yes! Let's do pasta — I'll chop, you stir. Way more fun than a restaurant anyway.", ko: "오, 좋아! 파스타 하자 — 나는 썰고 너는 볶자. 어차피 밖에서 먹는 것보다 훨씬 재밌잖아.", tip: "'I'll chop, you stir'처럼 같은 구조로 역할을 나누면 리듬감 있는 표현이 돼요." },
          { tone: "native", en: "I'm totally in. How about that one-pot chicken thing we tried last month? I'll run to the store for the ingredients.", ko: "완전 좋아. 지난달에 해 봤던 원팟 치킨 어때? 내가 재료 사 오게.", tip: "'run to the store'는 잠깐 가게에 다녀온다는 자연스러운 구어예요." },
          { tone: "formal", en: "I'd love that. Perhaps we could try a simple recipe together — I'll pick up whatever ingredients we need.", ko: "좋아. 간단한 레시피를 같이 해 보는 건 어때? 필요한 재료는 내가 사 올게.", tip: "'pick up'은 재료나 물건을 사 오다는 뜻이에요." }
        ]
      },
      {
        key: "what_to_watch",
        label: "오늘 밤 뭐 볼지 고르기",
        situation: "Emma asks what you're going to watch tonight — she's in the mood for a rom-com, but expects you to pick a thriller.",
        opening: {
          en: "Okay, important question: what are we watching tonight? I'm in the mood for a rom-com, but I know you'll pick a thriller.",
          ko: "자기, 중요한 질문: 오늘 밤 뭐 볼 거야? 나는 로코를 보고 싶은데, 넌 분명 스릴러 고를 거잖아."
        },
        options: [
          { tone: "casual", en: "Hey, I can do romance! Let's make a deal — rom-com tonight, thriller tomorrow.", ko: "어이, 나도 로맨스 볼 수 있어! 거래하자 — 오늘은 로코, 내일은 스릴러.", tip: "'make a deal'은 '거래하자, 절충하자'라는 가벼운 표현이에요." },
          { tone: "native", en: "Fine, you win — let's do the rom-com. But I get to pick the snacks, deal?", ko: "알았어, 네가 이겼어 — 로코 보자. 대신 간식은 내가 고른다, 어때?", tip: "'I get to pick'은 '내 몫의 선택권'이라는 구어 표현이에요." },
          { tone: "formal", en: "How about we compromise? We can watch a romantic comedy tonight and save the thriller for tomorrow.", ko: "절충하는 건 어때? 오늘은 로맨틱 코미디를 보고 스릴러는 내일로 미루자.", tip: "'compromise'는 서로 양보해 절충한다는 뜻이에요." }
        ]
      },
      {
        key: "meet_friends",
        label: "친구 모임 동행 초대",
        situation: "Emma's friends are having a small get-together on Saturday and she asks you to come meet them.",
        opening: {
          en: "So… my friends are having a little get-together on Saturday. I was wondering if you'd come with me — they really want to meet you.",
          ko: "있잖아… 토요일에 친구들이 작은 모임을 하거든. 나랑 같이 가 줄래? 친구들이 너를 정말 만나고 싶어 해."
        },
        options: [
          { tone: "casual", en: "Of course! I'm a little nervous, not gonna lie — but I'd love to meet them.", ko: "당연히 가야지! 솔직히 좀 긴장되는데 — 그래도 꼭 만나고 싶어.", tip: "'not gonna lie'는 솔직히 말하면이라는 뜻의 구어체 표현이에요." },
          { tone: "native", en: "Absolutely — I'd love to. Just tell me what to bring and what not to talk about.", ko: "물론이지 — 좋아. 뭘 가져가야 할지, 뭘 말하면 안 되는지만 알려 줘.", tip: "'what not to talk about'은 금기 주제를 묻는 유머러스한 표현이에요." },
          { tone: "formal", en: "I'd be delighted to join you — thank you for inviting me. Shall I bring something for the group?", ko: "기꺼이 함께할게 — 초대해 줘서 고마워. 모임에 뭐 좀 가져갈까?", tip: "'I'd be delighted to'는 초대를 격식 있게 수락하는 표현이에요." }
        ]
      },
      {
        key: "rough_day",
        label: "힘든 하루 위로하기",
        situation: "Emma had a rough day at work and wants to stay in and order comfort food. She asks how your day was.",
        opening: {
          en: "Ugh, today was such a long day. Can we just stay in and order something comforting? How was your day?",
          ko: "아, 오늘 진짜 길고 힘들었어. 그냥 집에서 편안한 음식 시켜 먹는 건 어때? 너 오늘 하루는 어땠어?"
        },
        options: [
          { tone: "casual", en: "My day was fine — but forget me. Come here, tell me what happened.", ko: "내 하루는 괜찮았어 — 내 얘기는 됐고. 이리 와, 무슨 일 있었는지 말해 봐.", tip: "'forget me'는 내 얘기는 됐고 상대에게 집중할 때 쓰는 표현이에요." },
          { tone: "native", en: "Mine was busy but nothing special. What do you want to order? And don't leave out the best part of the story.", ko: "나도 바빴지만 별일 없었어. 뭐 시켜 먹을까? 그리고 오늘 있었던 얘기 핵심은 빼먹지 마.", tip: "'don't leave out ~'은 빼먹지 말라는 뜻이에요." },
          { tone: "formal", en: "My day was quite ordinary. Let's get you something comforting — tell me what happened when you're ready.", ko: "내 하루는 평범했어. 기분 좋아지는 걸로 시켜 먹자. 준비되면 무슨 일 있었는지 말해 줘.", tip: "'when you're ready'는 상대 속도에 맞춰 주는 배려 표현이에요." }
        ]
      },
      {
        key: "anniversary",
        label: "6개월 기념일 깜짝 준비",
        situation: "Emma asks if you remember what next Wednesday is — your six-month anniversary — and whether you should do something special.",
        opening: {
          en: "Wait — do you remember what next Wednesday is? … It's our six-month anniversary. Should we do something special?",
          ko: "잠깐 — 다음 주 수요일이 무슨 날인지 기억해? … 우리 사귄 지 6개월 되는 날이야. 뭐 특별한 거 해 볼까?"
        },
        options: [
          { tone: "casual", en: "Of course I remembered! I already have a little surprise planned — just wear something nice.", ko: "당연히 기억했지! 벌써 작은 깜짝 이벤트를 준비해 뒀어 — 예쁜 옷만 챙겨 입어.", tip: "'a little surprise planned'는 '작은 깜짝 준비가 있다'는 자연스러운 표현이에요." },
          { tone: "native", en: "Six months already? Okay, I'll plan the whole evening — all you need to do is show up at seven.", ko: "벌써 6개월이라고? 좋아, 그날 저녁은 내가 다 준비할게 — 너는 7시에 나타나기만 해.", tip: "'show up'은 나타나다·등장하다라는 구어 표현이에요." },
          { tone: "formal", en: "Of course I remember. I'd love to plan something special for us — would you prefer dinner out or a quiet evening at home?", ko: "당연히 기억하지. 우리를 위해 특별한 걸 준비하고 싶어 — 외식이 좋아, 아니면 집에서 조용히 보내는 게 좋아?", tip: "'would you prefer ~ or ~?'는 선택지를 정중히 묻는 표현이에요." }
        ]
      },
      {
        key: "make_up",
        label: "사소한 다툼 화해하기",
        situation: "You and Emma had a small argument earlier — you brushed her off while you were busy. She's still a little upset.",
        opening: {
          en: "Hey… are you still upset about earlier? I didn't mean to brush you off — can we talk about it?",
          ko: "있잖아… 아까 일로 아직 속상해? 일부러 무시하려던 건 아니었어 — 얘기 좀 할 수 있어?"
        },
        options: [
          { tone: "casual", en: "I'm sorry too — I was just slammed. Let's talk, I'm listening.", ko: "나도 미안해 — 그냥 일이 너무 폭주했어. 얘기하자, 듣고 있을게.", tip: "'slammed'는 일이 너무 많아 정신없다는 구어 표현이에요." },
          { tone: "native", en: "Honestly, I was wrong to brush you off. You deserve my full attention — let's sit down and clear the air.", ko: "솔직히 말해서 무시한 건 내 잘못이야. 너한테 온전히 집중해야 할 사람이 나잖아 — 앉아서 오해 풀자.", tip: "'clear the air'는 오해·서운함을 풀어 분위기를 정리한다는 뜻이에요." },
          { tone: "formal", en: "I apologize — I shouldn't have brushed you off. You have my full attention now; let's talk it through.", ko: "미안해 — 그렇게 넘기지 말았어야 했는데. 지금은 온전히 집중할게, 차근차근 얘기해 보자.", tip: "'talk it through'는 끝까지 차분히 이야기해 해결한다는 뜻이에요." }
        ]
      },
      {
        key: "future_trip",
        label: "다음 달 여행 · 미래 이야기",
        situation: "Emma was looking at flights and asks where you'd like to go for a long weekend next month.",
        opening: {
          en: "I was scrolling through flights earlier… If we take a long weekend next month, where would you want to go? Just the two of us.",
          ko: "아까 항공권 좀 찾아봤거든… 다음 달에 긴 주말이 생기면 어디 가고 싶어? 우리 둘만."
        },
        options: [
          { tone: "casual", en: "Somewhere warm — I just want a beach and a drink with a tiny umbrella. You pick.", ko: "따뜻한 곳! 그냥 해변에서 파라솔 꽂힌 음료 마시고 싶어. 어디든 네가 정해.", tip: "'a drink with a tiny umbrella'는 휴양지 칵테일을 떠올리게 하는 위트 있는 표현이에요." },
          { tone: "native", en: "What about a short trip to Okinawa? Direct flights are cheap next month, and we could rent a car and explore.", ko: "오키나와 짧은 여행 어때? 다음 달에 직항이 싸더라, 렌터카 빌려서 구경 다녀도 좋고.", tip: "'What about ~?'은 가볍게 상대 의견을 묻는 제안 표현이에요." },
          { tone: "formal", en: "Somewhere peaceful with good food — perhaps a coastal city within a three-hour flight. What did you have in mind?", ko: "음식 맛있고 평화로운 곳이 좋아 — 비행기로 세 시간 이내의 해안 도시면 어떨까. 너는 어디 생각 있어?", tip: "'What did you have in mind?'은 상대 생각을 정중히 묻는 표현이에요." }
        ]
      }
    ],
    partner: "Emma (My Girlfriend)",
    partnerShort: "Emma",
    opening: {
      en: "Hey you — it's almost the weekend! What do you feel like doing on Friday night? I was thinking dinner somewhere nice, just the two of us.",
      ko: "자기야 — 이제 거의 주말이네! 금요일 밤에 뭐 하고 싶어? 우리 둘만 조용히 맛있는 저녁 어때?"
    },
    turns: [
      {
        options: [
          {
            tone: "casual",
            en: "Honestly? Anything works as long as it's with you. But maybe that little pasta place we always walk past?",
            ko: "솔직히? 너랑 같이면 아무 데나 좋아. 그런데 우리 맨날 지나치기만 하는 그 작은 파스타집 어때?",
            tip: "'as long as it's with you'는 '너랑 같이면 뭐든 좋다'는 다정한 표현이에요."
          },
          {
            tone: "native",
            en: "Let's finally try that Italian spot we keep bookmarking. I'll book us a table for Friday night.",
            ko: "우리 계속 찜해 두기만 한 그 이탈리안 집 드디어 가 보자. 내가 금요일 밤으로 자리 예약할게.",
            tip: "'bookmarking'은 나중에 가 보려고 찜해 둔다는 뜻, 'book a table'은 자리를 예약하다예요."
          },
          {
            tone: "formal",
            en: "I'd love to take you somewhere special this weekend. Would Friday evening work for you?",
            ko: "이번 주말에 너를 특별한 곳에 데려가고 싶어. 금요일 저녁 괜찮아?",
            tip: "'take you somewhere special'은 데이트를 정중하게 제안하는 표현이에요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "And after dinner, let's grab ice cream and wander by the river. No plans, just us.",
            ko: "그리고 저녁 먹고 나서는 아이스크림 사 들고 강변을 어슬렁대자. 계획 같은 건 없이, 그냥 우리 둘만.",
            tip: "'wander'는 정해진 목적 없이 어슬렁어슬렁 걷는다는 뜻이에요."
          },
          {
            tone: "native",
            en: "How about gelato after? There's a little shop by the bridge, and then we can take a slow walk along the river.",
            ko: "저녁 다음엔 젤라토 어때? 다리 옆에 작은 가게가 있는데, 그다음엔 천천히 강변을 걷는 거야.",
            tip: "'take a slow walk'는 서두르지 않고 천천히 걷는 데이트 코스 표현이에요."
          },
          {
            tone: "formal",
            en: "After dinner, I was hoping we could get some dessert and take a quiet walk by the river together.",
            ko: "저녁을 먹고 나서는 같이 디저트를 좀 먹고 강가를 조용히 걸으면 어떨까 해.",
            tip: "'I was hoping we could ~'는 부담 없이 부드럽게 제안하는 정중한 패턴이에요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "Careful — if you get ice cream on your nose, I'm definitely taking a picture.",
            ko: "조심해 — 코에 아이스크림 묻히면 사진 확실히 찍어 둘 거야.",
            tip: "'Careful —'으로 시작해 '코에 뭐 묻었어'처럼 살짝 놀려 주는 장난 표현이에요."
          },
          {
            tone: "native",
            en: "You've got a little something right there… nope, just kidding. You're pretty cute when you're this happy about dessert.",
            ko: "딱 거기 뭐 좀 묻었는데… 아, 아니야, 농담이야. 디저트 앞에서 이렇게 신 나 하는 너 진짜 귀여워.",
            tip: "'nope, just kidding'으로 살짝 놀린 뒤 'cute'로 받아 주면 장난스러운 분위기가 살아요."
          },
          {
            tone: "formal",
            en: "Forgive me for teasing, but you look genuinely happy whenever there's dessert in front of you — it's rather charming.",
            ko: "놀린 거 미안한데, 디저트만 앞에 있으면 진심으로 행복해 보여서 — 참 사랑스러워.",
            tip: "'Forgive me for teasing'은 장난을 정중하게 시작하는 표현이에요."
          }
        ]
      },
      {
        options: [
          {
            tone: "casual",
            en: "It's getting late, so let's head home. I'll walk you to your door — I don't want tonight to end yet.",
            ko: "늦었으니 이제 집에 가자. 문 앞까지 바래다줄게 — 오늘 밤이 아직 안 끝났으면 좋겠거든.",
            tip: "'walk you to your door'는 집 문 앞까지 바래다준다는 다정한 표현이에요."
          },
          {
            tone: "native",
            en: "Let me walk you home — I'm not ready for tonight to be over yet. Same time next Friday?",
            ko: "집까지 바래다줄게 — 오늘 밤이 벌써 끝나는 건 아쉬우니까. 다음 주 금요일 같은 시간에 또 볼까?",
            tip: "'I'm not ready for tonight to be over'는 아쉬움을 센스 있게 표현하는 말이에요."
          },
          {
            tone: "formal",
            en: "It's getting late, so I'll walk you home. Thank you for such a lovely evening — I'd love to do this again soon.",
            ko: "늦어서 집까지 바래다줄게. 정말 근사한 저녁이었어, 고마워 — 조만간 또 이렇게 한번 하자.",
            tip: "'I'd love to do this again soon'은 다음 약속을 자연스럽게 암시하는 마무리 멘트예요."
          }
        ]
      }
    ],
    replies: [
      {
        casual: {
          en: "Ha, you're so cheesy — I love it. That little pasta place? Yes! I've been dying to try their carbonara. Pick me up at seven?",
          ko: "하, 완전 오글거려 — 그런데 좋아. 그 작은 파스타집? 좋아! 나 그 집 카르보나라 꼭 먹어 보고 싶었어. 7시에 데리러 와 줄 거지?"
        },
        native: {
          en: "Oh, good call — I've been eyeing that place too. Seven on Friday works. And let's ask for the table by the window.",
          ko: "오, 좋은 선택이야 — 나도 그 집 계속 눈여겨봤어. 금요일 7시 괜찮아. 창가 자리로 부탁하자."
        },
        formal: {
          en: "That sounds lovely — thank you for thinking of it. Friday evening works for me. Shall we say seven?",
          ko: "정말 근사하겠다 — 먼저 생각해 줘서 고마워. 나 금요일 저녁 괜찮아. 7시로 할까?"
        }
      },
      {
        casual: {
          en: "Yes! Ice cream at night is my favorite. And there's a new gelato shop right by the river — let's check it out.",
          ko: "좋아! 밤에 먹는 아이스크림이 제일 맛있지. 마침 강가에 새로 생긴 젤라토 가게도 있어 — 가 보자."
        },
        native: {
          en: "You read my mind — a slow walk by the river sounds perfect. I know a tiny gelato place right by the bridge.",
          ko: "내 마음 읽었네 — 강변을 천천히 걷는 거 완벽해. 나 다리 바로 옆에 작은 젤라토집 알아."
        },
        formal: {
          en: "That sounds wonderful. A quiet walk along the river after dinner is exactly what I'd like.",
          ko: "정말 멋질 것 같아. 저녁 후에 강가를 조용히 걷는 게 바로 내가 바라는 거야."
        }
      },
      {
        casual: {
          en: "Haha, don't you dare! … Okay, fine, one photo. Wow, look at the time — it's already past ten. So what's the plan now, mister?",
          ko: "하하, 절대 안 돼! … 아, 알았어, 한 장만. 와, 시간 좀 봐 — 벌써 10시 넘었네. 그래서 이제 뭐 할 건데, 이 양반?"
        },
        native: {
          en: "Oh please, I'm not going to lose to an ice cream cone that easily. … Hey, it's getting late already. One more stop, or call it a night?",
          ko: "에이, 내가 아이스크림 하나에 그렇게 쉽게 지진 않아. … 어, 벌써 늦었네. 한 군데 더 들를까, 아니면 오늘은 여기서 마무리할까?"
        },
        formal: {
          en: "Haha, I'll let it slide just this once. … My, it's already past ten. Shall we head home, or would you like to go somewhere else?",
          ko: "하하, 이번 한 번만 봐줄게. … 어머, 벌써 10시가 넘었네. 집에 갈까, 아니면 다른 데 좀 더 들를까?"
        }
      },
      {
        casual: {
          en: "I'd love that. Tonight was exactly what I needed — good food, a long walk, and you. Text me when you're home, okay? Good night!",
          ko: "나도 그래. 오늘 진짜 딱 내가 필요했던 저녁이었어 — 맛있는 거, 긴 산책, 그리고 너. 집에 도착하면 문자해, 알았지? 잘 자!"
        },
        native: {
          en: "I'd like that. Same time next Friday — and hey, I'm bringing the ice cream. Good night, you.",
          ko: "그렇게 하자. 다음 주 금요일 같은 시간에 — 그리고 아이스크림은 내가 사 갈게. 잘 자, 자기야."
        },
        formal: {
          en: "I'd be glad to have you walk me home. Thank you for a truly wonderful evening — let's do this again soon. Good night.",
          ko: "바래다줘서 고마워. 정말 멋진 저녁이었어 — 조만간 또 이렇게 하자. 잘 자."
        }
      }
    ]
  }
];
