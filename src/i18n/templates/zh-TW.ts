import type { LetterTemplate } from '../../data/templateCatalog';

export const ZH_TW_TEMPLATES: readonly LetterTemplate[] = [
  // =========================================================================
  // 1. GENERAL (未選擇導火線)
  // =========================================================================
  {
    spice: 1,
    culprit: 'general',
    subject: '離職申請 — {yourName}',
    defaultReason: '經過審慎考量，我決定邁向職涯的下一個階段。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

感謝這段時間團隊給予的機會與協助，接下來的交接期間我會把現有業務完整整理並留下文件，確保交接順利。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'general',
    subject: '離職通知',
    defaultReason: '我已準備轉往其他職務發展。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

請透過電子郵件寄送離職手續與設備歸還流程，方便我依程序辦理交接。我的最後工作日為 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'general',
    subject: '關於個人職涯頻寬的滾動式對齊',
    defaultReason: '我決定轉往對身心健康投資報酬率更明確的舞台。',
    body: `{bossName} 您好：

為了確保資訊透明並與各位利害關係人對齊，我在此主動啟動個人任期的退場機制。{reasonClause}

所有交接筆記我都已放上共用雲端，避免任何待辦事項漏接。祝福團隊持續發揮綜效、保持滿滿動能！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'general',
    subject: '趁我還剩最後一絲理智，我不幹了',
    defaultReason: '我的靈魂大概在第三季就已經出竅，現在總算要去把它找回來。',
    body: `{bossName}：

現在筆電每跳出一個通知都會觸發我的戰逃反應，而我正式選擇逃跑。{reasonClause}

離職前這段時間我會處於精神登出狀態，老實說跟過去這一個月應該也沒什麼差別。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 2. POINTLESS MEETING (無意義會議)
  // =========================================================================
  {
    spice: 1,
    culprit: 'pointless-meeting',
    subject: '離職申請 — {yourName}',
    defaultReason: '我希望轉往能擁有更多完整專注時間、深入完成核心工作的環境。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

接下來兩週我會以非同步方式完整撰寫進行中專案與交接文件，確保團隊銜接順暢。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'pointless-meeting',
    subject: '離職通知',
    defaultReason: '這件事寄封信就能說完，所以我真的只寄了這封信。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

請直接寄信提供離職流程即可，這件事不需要約快速同步、會前會或後續檢討會議。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'pointless-meeting',
    subject: '釋出我的行事曆頻寬',
    defaultReason: '我想把行事曆還給真正熱愛反覆對齊待辦事項的夥伴。',
    body: `{bossName} 您好：

在剛剛那場「為了下週腦力激盪而開的會前對齊會議」結束後，我決定正式結束在這邊的任期。{reasonClause}

交接文件都整理好了，完全不需要另開 45 分鐘的導讀會議。祝大家開會愉快、共識滿滿！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'pointless-meeting',
    subject: '已婉拒：任職（每週重複）',
    defaultReason: '我的行事曆排得像某個痛恨生產力的人在玩俄羅斯方塊。',
    body: `{bossName}：

如果我還要再聽一場 45 分鐘的視訊會議，看別人分享螢幕把投影片上的條列字一字不漏唸出來，我就要當場羽化登仙了。{reasonClause}

請順手把我移出所有「對齊同步的會前會」邀請名單。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 3. MICROMANAGER (緊迫盯人主管)
  // =========================================================================
  {
    spice: 1,
    culprit: 'micromanager',
    subject: '離職申請 — {yourName}',
    defaultReason: '我已接受一份能享有更高日常自主權與直接負責空間的職務。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

我已將所有進行中的交付項目、進度追蹤表與文件分門別類整理妥當，方便您在交接期間隨時掌握完整狀態。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'micromanager',
    subject: '離職通知',
    defaultReason: '我傾向在通訊軟體的綠燈不被當成績效指標的地方工作。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

您不需要特地約五分鐘進度確認來追蹤我的離職進度，所有事項週五下班前都會更新在追蹤表上。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'micromanager',
    subject: '主動每小時進度回報：本人即將離職',
    defaultReason: '我發現自己比較適合在寫一封信不用改三次字體大小的環境裡發揮。',
    body: `{bossName} 您好：

趁您還沒私訊「現在有空嗎？」之前，先主動奉上本小時最新進度：我正式提離職了。{reasonClause}

我已經把離職交接表按分鐘分色標記好了，方便您即時監看。祝未來一切順利！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'micromanager',
    subject: '關於我在貴公司的最後一口氣',
    defaultReason: '離開座位四分鐘去裝水不該觸發主管的失蹤協尋機制。',
    body: `{bossName}：

恭喜您，以後再也不用像老鷹盯著田鼠一樣死盯著我的共用文件游標了。{reasonClause}

對，我很確定。不，這封離職信寄出前不用給您先審稿。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 4. MEANINGLESS WORK (沒意義的瞎忙)
  // =========================================================================
  {
    spice: 1,
    culprit: 'meaningless-work',
    subject: '離職申請 — {yourName}',
    defaultReason: '我希望轉往日常工作能帶來更直接、具體成果的職位。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

感謝這段時間與團隊共事的機會，接下來兩週我會妥善整理檔案與交接筆記，讓所有工作順利銜接。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'meaningless-work',
    subject: '離職通知',
    defaultReason: '我希望能把工時花在真的會上線、會被使用的專案上。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

離開前我會把剩下的簡報、追蹤表與進度彙整全數上傳至共用資料夾，離職流程請再以信件通知。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'meaningless-work',
    subject: '正式終止本人對簡報經濟學的貢獻',
    defaultReason: '我意識到我的人生天命並不是排版那些第二週就會被默默封存的季度藍圖。',
    body: `{bossName} 您好：

經過嚴謹盤點我的產出與實質影響力比例後，我決定優雅地結束在這邊的任期。{reasonClause}

我還特地做了一份「用來追蹤進度追蹤表狀態的追蹤表」，確保各項指標持續高度可見。祝團隊下一個大計畫動能滿滿！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'meaningless-work',
    subject: '從專業瞎忙界光榮退休',
    defaultReason: '我剛花了六小時精修一份 40 頁、全世界永遠不會有人點開的簡報。',
    body: `{bossName}：

如果我還要再把任何一個彩色方塊在專案藍圖上移來移去，只為了讓高層覺得事情有在推進，我就要直接走進海裡了。{reasonClause}

我做過的所有試算表就放心歸檔進黑洞吧，反正上一季的「最高優先事項」也都死在那裡。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 5. "WE'RE A FAMILY" (「我們是一家人」)
  // =========================================================================
  {
    spice: 1,
    culprit: 'were-a-family',
    subject: '離職申請 — {yourName}',
    defaultReason: '我已選擇轉往職責邊界更清晰、職涯發展制度更明確的環境。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

很感謝與各位共事的這段時光，接下來兩週我會全力配合完成各項專案與窗口交接。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'were-a-family',
    subject: '離職通知',
    defaultReason: '我原本的親戚已經夠多了，而且他們都不會給我打績效改善計畫。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

離職流程一切從簡即可，不需要辦強制參加的歡送披薩派對，人資文件備妥後請直接寄給我。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'were-a-family',
    subject: '正式申請從公司大家庭獨立分戶',
    defaultReason: '我準備轉往一家習慣用薪資單、而不是冷掉的披薩來表達感謝的公司。',
    body: `{bossName} 您好：

既然「我們在這裡都是一家人」，那我也跟您報備一下人生大事：我決定正式搬出去了。{reasonClause}

謝謝公司送的印字保溫瓶，以及每一場感人肺腑的熱血全員大會。我的工作量就請各位表兄弟姊妹平均分攤吧！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'were-a-family',
    subject: '晚飯前正式離家出走',
    defaultReason: '真正的家人不會把晚上九點傳來的加班訊息包裝成「凝聚情感」。',
    body: `{bossName}：

身為這個「大家庭」裡還在做無薪加班的苦命成員，我決定打包便當盒離家出走了。{reasonClause}

共用雲端、緊急試算表跟每晚七點四十五分突然燒起來的「急件」通通歸您撫養，我只要回我晚上的時間和睡眠的單獨監護權。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 6. NO RAISE (不給加薪)
  // =========================================================================
  {
    spice: 1,
    culprit: 'no-raise',
    subject: '離職申請 — {yourName}',
    defaultReason: '我已接受一份與目前市場行情及工作範疇更相符的新職務。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

感謝這段時間累積的歷練與收穫，離職前我會把負責的專案完整文件化並做好交接。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'no-raise',
    subject: '離職通知',
    defaultReason: '我的房東不接受用「表現超越預期」的考績評語抵房租。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

如果現在預算突然奇蹟似地出現，我也沒有意願接受留任加薪方案。請直接以電子郵件寄送離職手續。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'no-raise',
    subject: '關於個人薪酬藍圖的外部校準',
    defaultReason: '雖然 1.5% 的調薪幅度與虛擬表揚徽章令人動容，但通貨膨脹顯然有不同的想法。',
    body: `{bossName} 您好：

重新回顧最近的績效面談後，我決定向外部市場尋求更具競爭力的薪酬對齊。{reasonClause}

由衷希望下一輪預算能順利解鎖，造福未來接手我座位的新夥伴。祝公司營收屢創新高、成本控管再創佳績！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'no-raise',
    subject: '把我的「高度潛力」兌換成法定貨幣',
    defaultReason: '您才剛跟我說沒有調薪預算，轉頭就在全員大會宣布公司營收創歷史新高。',
    body: `{bossName}：

我試著拿「高層能見度」去超市結帳，結果店員差點叫保全，所以我決定正式離職。{reasonClause}

祝您順利花比我半年前要求的加薪多三成的薪水，重新找人來補我的缺。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 7. OFFICE POLITICS (辦公室政治)
  // =========================================================================
  {
    spice: 1,
    culprit: 'office-politics',
    subject: '離職申請 — {yourName}',
    defaultReason: '我希望轉往一個更能直接以實際工作成果衡量表現的團隊環境。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

接下來兩週我會秉持專業態度配合交接，並為所有進行中的工作留下清楚明確的文件紀錄。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'office-politics',
    subject: '離職通知',
    defaultReason: '我是來做事的，不是來競選功勞或經營派系聯盟的。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

所有交接事項我都會以白紙黑字留存紀錄，避免我離開後出現任何創意解讀。離職流程請再寄信通知。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'office-politics',
    subject: '退出這場利害關係人宮鬥棋局',
    defaultReason: '我打算去一個「把事做好」稍微比「慶功信副本抄送給誰」更重要的地方。',
    body: `{bossName} 您好：

在與自身理智深度對齊後，我決定辭去在這裡的職務。{reasonClause}

每一項交付成果我都已附上時間戳記與負責人，確保高層對「究竟是誰做的」擁有最高透明度。祝各位步步高升！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'office-politics',
    subject: '從辦公室宮廷劇正式殺青',
    defaultReason: '人生這麼珍貴，實在不該浪費在解讀茶水間結盟和在一對一會議裡互相記仇。',
    body: `{bossName}：

我剛突然清醒了——我居然在把真實的人生歲月，消耗在根本無關緊要的辦公室權力鬥爭上。{reasonClause}

功勞、頭銜、地盤通通留給大家去搶吧，我要把我的人生拿回來了。我的最後一天是 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 8. RTO MANDATE (強制回辦公室)
  // =========================================================================
  {
    spice: 1,
    culprit: 'rto-mandate',
    subject: '離職申請 — {yourName}',
    defaultReason: '我已接受一份遠距職務，能更契合我發揮最高效率的工作型態。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

感謝這段期間的照顧與支持，我會完成交接計畫並在離職後盡速寄回公司配備。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'rto-mandate',
    subject: '離職通知',
    defaultReason: '單程通勤一小時進公司，只為了戴著耳機開視訊會議，實在毫無道理。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

請寄送預付運費的紙箱讓我寄回筆電與門禁卡，就不用特地進總部刷最後一次卡衝出勤數據了。我的最後工作日為 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'rto-mandate',
    subject: '申請退出「走廊偶遇創新計畫」',
    defaultReason: '塞車 55 分鐘到辦公室，只為了跟遠距同事開線上會議，這段體驗真的讓我大開眼界。',
    body: `{bossName} 您好：

為了保護開放式辦公室珍貴的互動能量，我決定轉往別家公司全職居家辦公。{reasonClause}

祝福日光燈管與門禁刷卡報表能為團隊激盪出源源不絕的創新火花！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'rto-mandate',
    subject: '永久回歸自家沙發辦公',
    defaultReason: '我拒絕每天在車陣裡塞 90 分鐘，只為了替一份不是我簽的商辦租約撐場面。',
    body: `{bossName}：

門禁追蹤儀表板要傳來壞消息了：我決定離職。{reasonClause}

我要告別微溫的茶水間咖啡、超大聲的鄰桌同事和有拉鍊的長褲，去一間看重產出而不是看椅子溫度的公司。祝各位享受走廊綜效。我的最後工作日為 {lastDay}。

— {yourName}`,
  },

  // =========================================================================
  // 9. REORG / LAYOFFS (組織重整 / 裁員)
  // =========================================================================
  {
    spice: 1,
    culprit: 'reorg-layoffs',
    subject: '離職申請 — {yourName}',
    defaultReason: '在近期的組織調整之後，我決定尋找一個長期方向更穩定的發展機會。',
    body: `{bossName} 您好：

謹以此信正式提出離職申請。{reasonClause}

祝福您與調整後的新團隊一切順利，接下來兩週我會專注將手邊專案整理清楚並完整交接。我的最後工作日為 {lastDay}。

敬祝 順心
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'reorg-layoffs',
    subject: '離職通知',
    defaultReason: '九個月換三次組織圖，已經是我對「用更少資源做更多事」的忍耐極限。',
    body: `{bossName}：

我決定辭去目前的職務。{reasonClause}

離職文件請轉交給這週剛好負責管人資的那個部門，我會在離開前把交接筆記整理妥當。我的最後一天是 {lastDay}。

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'reorg-layoffs',
    subject: '主動精簡本人編制',
    defaultReason: '歷經三次組織重整和四次部門更名後，我想替高層省下一份簡報。',
    body: `{bossName} 您好：

為了響應公司「敏捷轉型」的宏大願景，我決定自願將自己從組織架構圖上精簡掉。{reasonClause}

我的專案就放心併入新成立的卓越中心吧。祝大家下週二都能順利弄清楚自己的直屬主管是誰！我的最後工作日為 {lastDay}。

誠摯祝福
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'reorg-layoffs',
    subject: '趁下一次神祕行事曆邀請來之前先走一步',
    defaultReason: '我們公司的組織圖變動得比天氣預報還快，已經沒人知道產品到底是誰負責的了。',
    body: `{bossName}：

我決定在第四位新副總空降來幫我們部門改名之前，先跳下這座旋轉木馬。{reasonClause}

祝公司順利「用更少人做更多事」，直到最後連負責做更多事的人都不剩為止。我的最後一天是 {lastDay}。

— {yourName}`,
  },
] as const;
