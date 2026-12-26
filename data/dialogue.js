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
