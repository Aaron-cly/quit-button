import type { LetterTemplate } from '../../data/templateCatalog';

export const ZH_HK_TEMPLATES: readonly LetterTemplate[] = [
  // =========================================================================
  // 1. GENERAL (未揀爆煲原因)
  // =========================================================================
  {
    spice: 1,
    culprit: 'general',
    subject: '辭職通知 — {yourName}',
    defaultReason: '經過慎重考慮，我決定展開事業的下一個階段。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

感謝公司與團隊一直以來的支持及機會。未來兩星期我會整理好手頭工作與交接文件，確保順利過渡。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'general',
    subject: '辭職通知',
    defaultReason: '我另有高就，準備轉去第二度發展。',
    body: `{bossName}：

我決定辭職。{reasonClause}

麻煩 email 通知我離職手續同還 laptop 安排，等我執好啲手尾交接。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'general',
    subject: 'Update 一下我個人 bandwidth 嘅最新安排',
    defaultReason: '我決定幫自己嘅精神健康止蝕。',
    body: `{bossName} 你好：

方便各位 stakeholder 掌握最新進度，喺度主動 update 下：我準備同公司 wrap up 呢段合作。{reasonClause}

Handover notes 會 upload 晒上 shared drive，確保冇甩漏。祝團隊繼續 synergy 滿滿，散水餅遲啲補返！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'general',
    subject: '未爆煲先劈炮：我唔撈喇',
    defaultReason: '我個靈魂上季已經辭咗職，淨返副軀殼喺度覆 email。',
    body: `{bossName}：

而家電腦一彈通知我就即刻想掉機走人，所以我真係唔撈。{reasonClause}

Last Day 前我會準時收工兼靈魂 offline，講真同上個月都冇咩分別。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 2. POINTLESS MEETING (開埋啲廢會)
  // =========================================================================
  {
    spice: 1,
    culprit: 'pointless-meeting',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我希望轉往一個更專注實幹、會議更精簡的工作環境。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

未來兩星期，我會以書面整理妥當所有手頭項目及交接文件，確保團隊順利銜接。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'pointless-meeting',
    subject: '辭職通知',
    defaultReason: '呢件事一封 email 搞掂，所以我真係淨係 send 呢封 email。',
    body: `{bossName}：

我決定辭職。{reasonClause}

離職流程直接 email 過我就得，唔使約 quick sync、唔使開會前會，更加唔使 huddle follow up。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'pointless-meeting',
    subject: '釋出我嘅 Calendar，留返俾大家慢慢開會',
    defaultReason: '等我將啲空位讓返俾真心熱愛日日 sync up、無限 follow up action items 嘅同事。',
    body: `{bossName} 你好：

啱啱開完「為咗下星期個 brainstorm 而開嘅 pre-meeting」，我決定正式退場。{reasonClause}

交接文件已經寫到清清楚楚，絕對唔使再開 45 分鐘會逐行讀。祝大家開會開到天長地久、永遠冇結論！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'pointless-meeting',
    subject: '已 Decline 邀請：返工（每週重複）',
    defaultReason: '我個 Calendar 密過地獄級俄羅斯方塊，全日冇半個鐘係用嚟真係做嘢。',
    body: `{bossName}：

如果我要再坐多場 45 分鐘廢會，睇住人 share screen 逐隻字照讀份 PPT，我真係會當場靈魂出竅。{reasonClause}

麻煩順手踢我出晒所有「sync up 嘅會前會」群組。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 3. MICROMANAGER (老細 mon 到實)
  // =========================================================================
  {
    spice: 1,
    culprit: 'micromanager',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我已接受一份更具自主空間、可獨立主導項目的新職位。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

我已將手頭項目、進度表及相關檔案分門別類整理妥當，方便交接期間隨時查閱。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'micromanager',
    subject: '辭職通知',
    defaultReason: '我比較想喺一間唔係靠粒 online 綠燈嚟睇表現嘅公司做嘢。',
    body: `{bossName}：

我決定辭職。{reasonClause}

唔使特登約五分鐘 check-in 問我辭職進度，啲交接事項星期五放工前會 update 晒喺 tracker。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'micromanager',
    subject: '主動每粒鐘 update：本人正式遞信',
    defaultReason: '我發現自己始終比較適合寫封普通 email 都唔使改三次 font size 嘅地方。',
    body: `{bossName} 你好：

趁你仲未 PM 問「得唔得閒？傾兩句」，我主動匯報今個鐘最新進度：我辭職喇。{reasonClause}

份 handover sheet 我仲貼心逐分鐘 colour-code 晒，方便你繼續 mon 實。我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'micromanager',
    subject: '即時狀態 update：我頂唔順，唔撈',
    defaultReason: '行開四分鐘去 pantry 斟杯水，其實唔使發晒癲咁搵人。',
    body: `{bossName}：

恭喜晒，以後唔使再死 mon 我個 Google Docs cursor。{reasonClause}

係，我好肯定唔撈。唔使，呢封辭職信唔使俾你過目。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 4. MEANINGLESS WORK (做埋啲無謂嘢)
  // =========================================================================
  {
    spice: 1,
    culprit: 'meaningless-work',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我希望轉往一個工作成果更具體、更有實際影響力的崗位發展。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

感謝這段時間與團隊共事的機會。未來兩星期我會妥善整理檔案及交接筆記，確保項目順利過渡。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'meaningless-work',
    subject: '辭職通知',
    defaultReason: '我想將時間擺返喺真係會出街、真係有人用嘅嘢上面。',
    body: `{bossName}：

我決定辭職。{reasonClause}

走之前我會將淨低嘅 deck、進度表同 summary upload 晒上 shared drive，離職安排再 email 通知我就得。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'meaningless-work',
    subject: '正式結束本人對 PPT 工業嘅貢獻',
    defaultReason: '我終於領悟人生嘅意義，並唔係執靚份下禮拜就會入雪櫃嘅季度 roadmap。',
    body: `{bossName} 你好：

計清楚我做過嘅嘢有幾多真係有人睇之後，我決定正式收山。{reasonClause}

我仲特登整咗份「用嚟追進度表進度嘅 tracker」，等高層繼續睇到大家幾咁忙。祝下個大 project 順利！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'meaningless-work',
    subject: '扮工界光榮退休：我唔撈喇',
    defaultReason: '我啱啱嘥咗六個鐘執靚份 40 頁、全香港都唔會有人開嚟睇嘅 deck。',
    body: `{bossName}：

如果要我再喺份 PPT 度搬多格色塊扮有進度，我寧願即刻掉部機落維港。{reasonClause}

我整過嗰堆 Excel 同 PPT 放心掉晒入黑洞啦，反正上季啲「頭號重點項目」都已經唔知去咗邊。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 5. "WE'RE A FAMILY" (「公司係大家庭」)
  // =========================================================================
  {
    spice: 1,
    culprit: 'were-a-family',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我已選擇轉往權責分明、晉升制度更清晰的工作環境。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

感謝這段時間與各位同事並肩作戰。離職前兩星期，我會全力配合完成各項業務及對接交接。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'were-a-family',
    subject: '辭職通知',
    defaultReason: '我屋企親戚已經夠多，重點係冇一個會捽我數或者俾 PIP 我。',
    body: `{bossName}：

我決定辭職。{reasonClause}

離職一切從簡，唔使搞咩強制參加嘅 farewell pizza party，HR 執好文件直接 email 俾我就得。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'were-a-family',
    subject: '申請由「公司大家庭」搬出去獨立',
    defaultReason: '我想試下轉去一間用出糧過數、而唔係靠凍晒嘅 pizza 嚟多謝員工嘅公司。',
    body: `{bossName} 你好：

既然你成日講「大家係一家人」，咁我都同你交代聲人生大事：我準備搬出嚟自己住喇。{reasonClause}

多謝公司送嗰隻印字水樽，同埋每一場講心唔講金嘅 Town Hall。我啲嘢留返俾其他表兄弟姊妹攤分啦！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'were-a-family',
    subject: '未食晚飯，我正式離家出走',
    defaultReason: '真正屋企人唔會叫你白做 OT，仲將夜晚九點啲急件包裝成「唔好咁計較」。',
    body: `{bossName}：

身為呢個「大家庭」入面仲做緊冇補水 OT 嘅苦主，我決定執埋個飯盒離家出走。{reasonClause}

個 shared drive、救火 Excel 同每晚七點九彈出嚟嘅急件全部判晒俾你湊，我只要返我嘅放工時間。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 6. NO RAISE (凍薪唔加人工)
  // =========================================================================
  {
    spice: 1,
    culprit: 'no-raise',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我已接受一份與市場薪酬水平及個人職責更相符的新職務。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

感謝公司一直以來的栽培與歷練。未來兩星期我會整理好手頭項目的紀錄，確保交接順利。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'no-raise',
    subject: '辭職通知',
    defaultReason: '我個業主唔收「表現超出預期」嚟交租。',
    body: `{bossName}：

我決定辭職。{reasonClause}

就算公司呢刻奇蹟搵返 budget，我都唔會接 counter-offer。麻煩直接 email 離職手續俾我。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'no-raise',
    subject: '就本人人工展開外部 market benchmark',
    defaultReason: '雖然加嗰 1.5% 雞碎加埋口頭表揚好感人，但香港啲物價明顯冇咁易氹。',
    body: `{bossName} 你好：

重溫完最近次 appraisal 之後，我決定出面搵份同市價貼近啲嘅人工。{reasonClause}

真心祝願下輪 budget 早日批出，造福嚟緊接我個位嘅新人。祝公司業績繼續破紀錄、同時繼續慳到盡！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'no-raise',
    subject: '我嘅「無限潛力」正式兌現做真銀紙',
    defaultReason: '你上個禮拜先話冇 budget 加人工，轉頭 Town Hall 就吹到公司賺錢破紀錄。',
    body: `{bossName}：

我試過拎你開嗰堆空頭支票去街市買餸，個檔主叫我唔好阻住佢做生意，所以我真係唔撈。{reasonClause}

祝你順利出貴我三成嘅人工請新人返嚟補我個位。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 7. OFFICE POLITICS (擦鞋卸膊政治)
  // =========================================================================
  {
    spice: 1,
    culprit: 'office-politics',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我希望轉往一個更能以實際工作表現作為衡量標準的團隊。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

未來兩星期我會繼續保持專業，完成交接並為所有手頭工作留下清晰的書面紀錄。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'office-politics',
    subject: '辭職通知',
    defaultReason: '我返工係嚟做嘢，唔係嚟學卸膊操、擦鞋同搶 credit。',
    body: `{bossName}：

我決定辭職。{reasonClause}

所有交接細節我會白紙黑字寫清楚留底，費事我走咗之後有人搵我食死貓。離職手續請 email 通知。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'office-politics',
    subject: '退出辦公室權力遊戲',
    defaultReason: '我揀返一間「真係做好件事」起碼重要過「慶功 email CC 邊個」嘅公司。',
    body: `{bossName} 你好：

同自己個理智深度 align 完之後，我決定正式退場。{reasonClause}

每份 deliverable 都已經 mark 晒時間同負責人，確保高層一睇就知邊個真係有落手。祝各位向上管理大師步步高陞！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'office-politics',
    subject: '辦公室宮心計正式煞科，唔玩喇',
    defaultReason: '人生流流長，唔應該日日嘥心機防人篤背脊同解讀 pantry 小圈子。',
    body: `{bossName}：

我終於醒覺，自己原來喺度嘥緊青春睇人擦鞋、搶功同玩卸膊操。{reasonClause}

啲功勞、銜頭同成個山頭留返俾大家慢慢爭，我要拎返自己條命。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 8. RTO MANDATE (迫返寫字樓)
  // =========================================================================
  {
    spice: 1,
    culprit: 'rto-mandate',
    subject: '辭職通知 — {yourName}',
    defaultReason: '我已接受一份全遙距工作職位，更切合我最高效的工作模式。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

感謝這段時間的支持與協作。我會妥善完成交接計劃，並按安排歸還公司電腦及相關設備。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'rto-mandate',
    subject: '辭職通知',
    defaultReason: '日日逼一個鐘地鐵返寫字樓，只係為咗戴住耳機開 Zoom，完全講唔通。',
    body: `{bossName}：

我決定辭職。{reasonClause}

麻煩安排速遞上門收返部 laptop 同員工證，唔好叫我特登逼車返去拍最後一次卡刷出勤率。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'rto-mandate',
    subject: '申請退出「返公司偶遇激發靈感計劃」',
    defaultReason: '塞足一個鐘車返寫字樓，淨係為咗同隔籬枱同事開 Teams，真係令我大開眼界。',
    body: `{bossName} 你好：

為咗唔阻住 open office 繼續散發寶貴嘅「協作氣氛」，我決定去第二間公司全職 WFH。{reasonClause}

祝公司凍到震嘅冷氣同拍卡紀錄表，繼續幫大家激發無限靈感！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'rto-mandate',
    subject: '永久回歸屋企張梳化返工',
    defaultReason: '我拒絕日日喺地鐵逼到變沙甸魚，只係為咗幫份唔關我事嘅寫字樓租約撐場。',
    body: `{bossName}：

拍卡機今日有壞消息要通知：我唔撈喇。{reasonClause}

我要告別難飲嘅 pantry 咖啡、講電話大聲到拆天嘅隔籬位，同埋著裇衫返工嘅日子，去間睇產出唔係睇坐夠幾粒鐘嘅公司。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 9. REORG / LAYOFFS (執位 / 派大信封)
  // =========================================================================
  {
    spice: 1,
    culprit: 'reorg-layoffs',
    subject: '辭職通知 — {yourName}',
    defaultReason: '因應公司近期的架構調整，我決定尋求長遠方向更穩定的發展機會。',
    body: `{bossName} 您好：

謹此正式通知，本人決定辭去現有職位。{reasonClause}

祝願你與調整後的新團隊一切順利。未來兩星期我會專注整理手頭項目，妥善做好交接。本人最後工作日為 {lastDay}。

祝 工作順利
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'reorg-layoffs',
    subject: '辭職通知',
    defaultReason: '九個月執三次位換三張 org chart，一個人做三個人嘢已經到極限。',
    body: `{bossName}：

我決定辭職。{reasonClause}

離職文件麻煩轉交俾今個禮拜暫時負責管 HR 嗰隊，走之前我會留低清楚嘅交接紀錄。我嘅最後工作日係 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'reorg-layoffs',
    subject: '主動幫公司減省本人呢個 headcount',
    defaultReason: '捱過三次大執位同四次部門改名，我決定幫高層慳返份重組 PPT。',
    body: `{bossName} 你好：

為咗配合公司「靈活轉型」嘅大方向，我主動將自己由張 org chart 度 cut 走先。{reasonClause}

我啲手頭項目放心併入新開嗰隊 Centre of Excellence 啦。祝大家下禮拜仲搞得清自己究竟跟邊個老細！我嘅最後工作日係 {lastDay}。

多謝晒
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'reorg-layoffs',
    subject: '趁 HR 未派大信封，我遞信先',
    defaultReason: '公司張 org chart 轉得快過打風掛波，已經冇人知個 product 究竟邊個話事。',
    body: `{bossName}：

趁第四位空降 VP 仲未嚟幫部門改名、HR 又仲未約入房派大信封，我決定自己跳船先。{reasonClause}

祝公司繼續「用更少人做更多嘢」，做到最後一個肯做嘢嘅都走埋為止。我嘅 Last Day 係 {lastDay}。

— {yourName}`,
  },
] as const;
