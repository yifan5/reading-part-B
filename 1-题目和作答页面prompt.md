Cursor Prompt: 构建考研英语新题型练习界面

背景与目标：
我正在构建一个考研英语新题型练习界面。我的目标是创建一个交互式的平台，能够动态加载和显示不同类型的考研英语题目，并提供用户作答、答案反馈和解析功能。我希望您能帮助我从头开始构建这个应用，包括数据模型、UI 组件、交互逻辑和基本样式。

项目环境：

我已经配置了 npm 环境，有node_modules文件夹
我的 JSON 题目文件（七选五.json, 小标题.json, 排序题.json）将放置在项目的 public/题目data 目录下。
详细需求与分步指示：

第一部分：数据模型定义 (src/data/types.ts)

请在文件 @/src/data/types.ts 中生成 TypeScript 接口定义。我将为您提供三种题型（七选五、小标题、排序题）的详细 JSON 结构描述。请为每种题型创建一个独立的接口，并确保所有字段都包含在内。同时，请创建一个名为 QuestionData 的联合类型，它可以是这三种题型接口中的任意一种。所有接口都应该是 export 的。

七选五题目 JSON 结构：

json

复制
{
  "questionNumber": "20XXXX", // 例如 "201041" (年份加题号)
  "questionSource": "20XX年英语（X）第4X题", // 例如 "2010年英语（一）第41题"
  "fullText": "...", // 文章内容，可能包含换行符 `\n` 和下划线题号 `____(41)____`
  "question": "4X", // 题号，例如 "41"
  "candidateAnswers": ["[A]...", "[B]...", "..."], // 七个选项ABCDEFG,用[]来表示的，例如 `["[A] This is option A", "[B] This is option B"]`
  "answer": "[A]", // 该题的正确答案,也是用[]来表示，例如 "[A]"
  "questionType": "七选五",
  "explanation": "..." // 题目解析内容
}
小标题题目 JSON 结构：

json

复制
{
  "questionNumber": "20XXXX", // 例如 "201141"
  "questionSource": "20XX年英语（X）第4X题", // 例如 "2011年英语（一）第41题"
  "fullText": "...", // 文章内容，可能包含换行符 `\n` 和长下划线题号 `（41）________________________________________`。注意"fullText"中的段落没有题号的默认为整个段落的大意总结。
  "question": "Choose the best statement from the list A-G for paragraph 4X", // 完整的题目描述
  "candidateAnswers": ["[A]...", "[B]...", "..."], // 七个选项ABCDEFG,用[]来表示的，同七选五
  "answer": "[C] Decide if the time is right", // 正确答案，例如 "[C] Decide if the time is right"
  "questionType": "小标题题",
  "explanation": "..." // 题目解析内容
}
排序题题目 JSON 结构：

json

复制
{
  "questionNumber": "20XXXX", // 例如 "201241" (年份加题号)
  "questionSource": "题目来源", // 例如 "2012年英语（一）第41题"
  "fullText": "...", // 完整文章内容（41-45为一篇文章，fulltext内容一样）
  "question": "41.()-42.()-43.()-44.()-E（已固定）-45.()", // 包含题号顺序信息（如"41.()-42.()-43.()-44.()-E（已固定）-45.()"）
  "candidateAnswers": ["[A]...", "[B]...", "..."], // 候选答案（每个对应段落的前一句话），例如 `["[A] This is sentence A", "[B] This is sentence B"]`
  "answer": "A,B,C,D,E", // 正确答案字符串，例如 "A,B,C,D,E"
  "questionType": "排序题",
  "explanation": "..." // 题目解析内容
}
第二部分：通用文本处理组件 (src/components/FormattedText.tsx, src/components/BlankedText.tsx)

请在文件 @/src/components/ 目录下生成以下两个通用组件。

FormattedText.tsx (处理 \n 换行)

目的： 将字符串中的 \n 转换为 <br /> 标签。
要求： 接受一个 text: string 属性。安全渲染，避免 dangerouslySetInnerHTML。
BlankedText.tsx (处理下划线和 \n 换行)

目的： 处理两种下划线标记并转换为 HTML 元素，同时处理 \n 换行。
要求： 接受一个 text: string 属性。
解析规则：
对于七选五的标记 ____(XX)____ (例如 ____(41)____)，其中 XX 是数字，请将其替换为一个 <span class="blank-underline">____</span><span class="blank-number">({XX})</span> 结构。____ 部分应有足够的宽度。
对于小标题的标记 （XX）________________________________________ (例如 （41）________________________________________)，其中 XX 是数字，请将其替换为一个 <span class="blank-number">（{XX}）</span><span class="long-underline"></span> 结构，其中 long-underline 是一个很长的下划线。
同时，此组件也应将 text 中的所有 \n 字符转换为 <br /> 标签（可以复用 FormattedText 的逻辑）。
安全要求： 确保安全渲染，避免 XSS 风险。
第三部分：核心题目显示组件 (src/components/QuestionDisplay.tsx)

请在文件 @/src/components/QuestionDisplay.tsx 中生成一个 React TypeScript 函数式组件，名为 QuestionDisplay。

属性： 接受一个名为 question 的 QuestionData 类型属性（QuestionData 类型定义在 @/src/data/types.ts 中）。
逻辑：
组件内部需要根据 question.questionType 的值，使用 switch 语句来条件性地渲染不同的子组件：
如果 questionType 是 "七选五"，渲染 SevenFiveQuestion 组件。
如果 questionType 是 "小标题题"，渲染 SmallHeadingQuestion 组件。
如果 questionType 是 "排序题"，渲染 OrderingQuestion 组件。
每个子组件都应该接收完整的 question 作为 data 属性。
如果 questionType 未知，则显示一个简单的 <div>未知题型</div>。
子组件骨架： 请同时生成 SevenFiveQuestion、SmallHeadingQuestion 和 OrderingQuestion 这三个子组件的初始骨架。每个骨架只需包含一个 <h2> 标题，显示题型名称和 data.questionNumber，以及一个可折叠的“解析”模块占位符（初始隐藏，点击“查看解析”按钮显示 data.explanation）。
第四部分：主应用逻辑与筛选 (src/App.tsx)

请修改文件 @/src/App.tsx。

数据加载：

导入 useState 和 useEffect 钩子，以及 @/src/data/types.ts 中定义的类型。
在 App 组件内部，使用 useState 创建一个状态 allQuestions，类型为 QuestionData[]，初始值为空数组。
使用 useEffect 钩子在组件挂载时异步加载 JSON 文件：
从 public/data/七选五.json、public/data/小标题.json、public/data/排序题.json 加载数据。
将所有加载到的题目数据合并到一个数组中，并更新 allQuestions 状态。
请处理加载过程中的错误，并在加载时显示“数据加载中...”文本。
顶部筛选器：

创建三个 useState 状态来分别存储当前选中的“题型”（selectedType）、“考试种类”（selectedSource）、“年份”（selectedYear）。
下拉框选项生成：
“题型”选项：["全部", "七选五", "小标题题", "排序题"]。
“考试种类”选项：从 allQuestions 中动态提取所有唯一的 questionSource 中的“英语（一）”, “英语（二）”, “英语”部分，并包含“全部”选项。
“年份”选项：从 allQuestions 中动态提取所有唯一的年份，并包含“全部”选项。
在 return 语句中，在 <h1> 标题下方，创建三个 <select> 下拉框，分别绑定到这三个状态。
颜色标识： 在下拉框的选项文本中，为“七选五”、“小标题题”、“排序题”分别用不同颜色（例如：蓝色、绿色、橙色）表示。这可以通过内联样式或 CSS 类实现。
题目过滤与显示：

实现一个筛选函数 getFilteredQuestions()，它根据当前选中的 selectedType、selectedSource、selectedYear 来过滤 allQuestions。
selectedType 匹配 questionType。
selectedSource 匹配 questionSource 中包含的考试种类（例如“英语（一）”）。
selectedYear 匹配 questionSource 中包含的年份。
在筛选器下方，显示当前筛选出的题目数量。
在筛选出的题目列表中，暂时只显示第一道筛选出的题目，通过导入并渲染 QuestionDisplay 组件实现。
第五部分：具体题型组件实现 (填充 QuestionDisplay.tsx 中的骨架)

请修改文件 @/src/components/QuestionDisplay.tsx，填充 SevenFiveQuestion、SmallHeadingQuestion 和 OrderingQuestion 这三个组件的详细内容。

通用要求：

所有题型页面显示为：左右两侧分布，并且左右两侧独立滚动。
左侧为“文章内容”板块，右侧为“作答部分”。
在左上角标注题目信息及 data.questionSource。
作答区下方有“查看答案和解析”按钮，点击后：
根据正确答案，选对的显示红色，选错的显示绿色。
解析部分（data.explanation）在每道作答后的题目的下拉模块中，点击“查看”按钮显示。

5.1 七选五题目 (SevenFiveQuestion)

左侧“文章内容”：
输入 data.fullText 部分内容。
注意需要把换行符的部分做实际的换行，使用 @/src/components/BlankedText.tsx 处理。
题目的部分加上下划线 ____（41）____ 来突出表示，使用 @/src/components/BlankedText.tsx 处理。
右侧“作答部分”：
“题目选项”： 显示 data.candidateAnswers 的内容。[A]-[G] 是选项，后面的句子是该选项的内容。每个选项一个小模块，内容注意自动换行。
“作答区”：
题目序号为 data.question 的内容，即 41-45。
为每个题目设置七个选项 A-G 的序号进行选择（例如，显示 A-G 按钮，用户点击后将选项关联到对应题号）。
使用 useState 管理用户对 41-45 题的选择。
交互逻辑： 用户点击选项，将选项与题目序号进行关联。用户点击完五道题目后，点击“查看答案和解析”按钮。

5.2 小标题题目 (SmallHeadingQuestion)

左侧“文章内容”：
输入 data.fullText 部分内容。
注意需要把换行符的部分做实际的换行，使用 @/src/components/BlankedText.tsx 处理。
题目的部分加上下划线 （41）________________________________________ 来突出表示，要长一些，每遇到一个题号就另起一行，所有题号为单独一行。
如果 fullText 中没有提及题目序号就不用显示下划线，分清楚段落进行换行即可。
右侧“作答部分”：
“题目选项”： 显示 data.candidateAnswers 的内容。[A]-[G] 是选项，后面的句子是该选项的内容。每个选项一个小模块，内容注意自动换行。
“作答区”：
题目为 data.question 的内容，注意保留完整。
序号为 data.questionNumber 中去掉年份的部分，即 41-45。
为每个题目设置七个选项 A-G 的序号进行选择（例如：41题：Choose the best match for Terence Stephenson from the list A-G，换行，显示 A-G 七个按钮进行选择）。
使用 useState 管理用户对 41-45 题的选择。
交互逻辑： 用户点击选项，将选项与题目序号进行关联。用户点击完五道题目后，点击“查看答案和解析”按钮。

5.3 排序题题目 (OrderingQuestion)

左侧“文章内容”：
结合 data.candidateAnswers 输入 data.fullText 部分内容。
需要将 data.fullText 中的段落与 data.candidateAnswers 中的 [A]...[G] 进行匹配。
显示格式为 [A] + 该段完整内容，以此类推 [B] + 该段完整内容...[G] + 该段完整内容，并整合到“文章内容”板块中。
注意需要把换行符的部分做实际的换行，使用 @/src/components/FormattedText.tsx 处理。
右侧“作答部分”：
“题目选项”： 显示 data.question 的内容，例如 "41.()-42.()-43.()-44.()-E（已固定）-45.()"，其中包括题号和已固定的选项，完整显示即可。
“作答区”：
每个序号是 data.questionNumber 中去掉年份的部分，即 41-45。
为每个序号设置七个选项 A-G 的序号进行选择。
每点击选择一道题，“题目选项”的 () 里显示该题的选择序号。
使用 useState 管理用户对 41-45 题的选择，并更新 data.question 字符串中 () 的显示。
交互逻辑： 用户点击选项，将选项与题目序号进行关联。用户点击完五道题目后，点击“查看答案和解析”按钮。
第六部分：样式与美化 (src/index.css 或其他 CSS 文件)

请提供必要的 CSS 样式，以实现上述布局和视觉效果。

全局样式： 基础字体、边距等。
左右布局： 实现左右两侧各占 50% 宽度，并且左右两侧独立滚动（overflow-y: auto）。
筛选器样式： 下拉框和选项的颜色标识。
题目选项模块： 为 candidateAnswers 中的每个选项小模块添加样式（例如：圆角、边框、内边距、自动换行）。
下划线样式： 为 .blank-underline, .blank-number, .long-underline 添加样式，使其清晰可见且符合描述。
作答区样式： 确保选择区域清晰。
答案反馈颜色： 正确答案显示红色，错误答案显示绿色。
解析模块： 可折叠的解析区域样式。
最终要求：

请为每个组件提供完整的 TypeScript React 代码，包括所有必要的导入。
请为所有 CSS 样式提供完整的 CSS 代码，并指示应放置在哪个文件中（例如 src/index.css）。
请在代码中添加必要的注释，解释复杂逻辑。
请确保代码的健壮性，处理可能的空值或未定义情况。