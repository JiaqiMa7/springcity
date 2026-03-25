# Spring City - AI 驱动的 3D 等距城市建设与生活模拟游戏

这是一个基于 Web 的 3D 等距视角城市建设与生活模拟游戏（类似于简化版的《模拟城市》加上《模拟人生》的 AI 元素）。该项目使用了 React、Three.js (@react-three/fiber) 进行渲染，并深度集成了 Google Gemini API 来生成动态叙事和智能体行为。

## 主要功能和特点

### 3D 城市建设与管理

#### 等距视角 (Isometric View)
玩家在一个 60x60 的网格地图上建造道路、住宅、商业区、工业区、学校、医院、地标建筑（如大剧院、博物馆、体育场等）。

#### 资源管理
需要管理资金、食物（支持进出口）、科技点数和市民幸福度。

#### 环境系统
拥有完整的日夜循环、四季更替（春夏秋冬）和动态天气系统（晴、雨、雪、云）。

### AI 驱动的市民生活 (Agent Simulation)

#### 个性化市民
每个市民都有由 Gemini 生成的性格、外貌配色和七大性格特质（如贪婪、信仰、厌工、同理心等）。

#### 特定角色乱入
预设了大量流行文化角色，包括《辛普森一家》（Homer, Bart, Mr. Burns）、《亚当斯一家》（Gomez, Morticia）、《瑞克和莫蒂》以及《博物馆奇妙夜》中的展品（泰迪·罗斯福、霸王龙等）。

#### AI 日记与社交
市民会根据当天的经历和性格写日记，并与其他市民建立人际关系（朋友/敌人），甚至进行对话。

#### 特殊行为模式
角色有特定的行为逻辑（例如：博尔特会在跑道上冲刺，文森特·梵高会在农田写生，博物馆展品在夜间复活）。

### 政治与投票系统

#### 提案与公投
游戏不仅仅是你单方面建造，AI 市民会根据当前城市的需求（缺粮、缺钱、缺娱乐）提出建筑提案。

#### 民主表决
市民会根据自己的家庭财富和性格特质对提案进行投票（Nomination -> Referendum），决定城市的发展方向。

### 生成式 AI 内容 (GenAI)

#### 市民创造器
允许玩家上传图片或输入描述，利用 Gemini 分析并生成对应的 3D 像素风格市民。

#### 社会风貌志
AI 会定期根据市民的日记和城市数据，生成一篇文言文或诗意风格的"社会风貌总结"。

#### 新闻系统
生成动态的城市新闻、八卦和突发事件。

### 视觉与交互

#### 程序化建筑
建筑模型通过代码动态生成（Three.js Primitives），具有体素/低多边形风格。

#### UI 交互
包含详细的信息面板、关系网可视化图表、家庭状态监控和建筑工具栏。

总的来说，这是一个具有高度自主性的"电子盆景"，你不仅是在造城，更是在观察一群由 AI 驱动的虚拟角色的悲欢离合！

# SkyMetropolis (Spring City Pro)

SkyMetropolis is an immersive **3D Isometric City-Building Simulation** that blends classic tycoon mechanics with a "Sims-like" social simulation, all powered by Generative AI (**Google Gemini**).

Unlike traditional city builders where citizens are just statistics, every resident in SkyMetropolis has a unique identity, personality, daily routine, and relationships. They go to work, interact with neighbors, form friendships or rivalries, and vote on city policies.

## 🌟 Key Features

### 🏙️ City Building & Management
*   **Infrastructure:** Build Roads, Residential zones, Farms, Factories, Schools, Hospitals, and cultural landmarks.
*   **Resource Management:** Balance Money, Food, Happiness, and Technology. Manage a "Burns Treasury" corporate fund.
*   **Dynamic Environment:** Experience a full Day/Night cycle, 4 Seasons (Spring, Summer, Autumn, Winter), and dynamic weather (Rain, Snow, Sunshine).

### 🤖 Generative AI Integration (Gemini)
The game uses the Google Gemini API as an AI "Dungeon Master":
*   **Citizen Creator:** Generate unique 3D citizen avatars and personalities from text descriptions or uploaded images.
*   **Dynamic Diaries:** Citizens write daily diary entries reflecting on their activities and the state of the city.
*   **Social Historian:** The AI summarizes the daily collective mood and events of the city.
*   **Quests & Proposals:** The AI generates dynamic goals and construction proposals based on current city needs.

### 🎭 Social Simulation
*   **Living Citizens:** Residents have traits (e.g., Greed, Faith, Work Aversion) that influence their behaviors and happiness.
*   **Relationships:** Citizens form complex relationship networks. Watch them chat, argue, or become best friends.
*   **Pop Culture Universe:** A chaotic crossover featuring hardcoded "Hero Citizens" like **Po (Kung Fu Panda)**, **The Simpsons**, **Rick & Morty**, **The Addams Family**, and NBA legends.

### 🎮 Interactive Events
*   **Voting System:** Families vote on new construction projects (Referendums).
*   **Special Behaviors:** Watch characters perform unique animations (e.g., Bolt sprinting, Po doing Kung Fu, Witches casting spells).
*   **Disasters & Bonues:** Food shortages, economic booms, and festive events.

---

## 🛠️ Tech Stack

*   **Frontend:** React (TypeScript)
*   **3D Engine:** `react-three-fiber` (Three.js)
*   **AI SDK:** `@google/genai`
*   **Styling:** Tailwind CSS

---

## 🚀 How to Deploy Locally

Since this project relies on modern React and TypeScript, the recommended way to run it locally is using **Vite**.

### Prerequisites
*   **Node.js** (v18 or higher recommended)
*   **npm** or **yarn**
*   A **Google Gemini API Key** (Get one at [aistudio.google.com](https://aistudiocdn.com/google-ai-studio))

### Step-by-Step Installation

1.  **Initialize a new React TypeScript project:**
    ```bash
    npm create vite@latest sky-metropolis -- --template react-ts
    cd sky-metropolis
    ```

2.  **Install Dependencies:**
    Install the 3D libraries and the GenAI SDK.
    ```bash
    npm install three @types/three @react-three/fiber @react-three/drei @google/genai
    ```

3.  **Organize Project Structure:**
    Copy the source files provided into your `src` folder, maintaining the following structure:
    ```
    src/
    ├── components/
    │   ├── CitizenCreator.tsx
    │   ├── IsoMap.tsx
    │   ├── StartScreen.tsx
    │   └── UIOverlay.tsx
    ├── services/
    │   └── geminiService.ts
    ├── App.tsx
    ├── constants.tsx
    ├── index.css
    ├── index.tsx  (Rename main.tsx to index.tsx or update index.html to point to main.tsx)
    └── types.ts
    ```
    *Note: If Vite created a `main.tsx`, you can paste the content of `index.tsx` into it.*

4.  **Configure API Key:**
    The project uses `process.env.API_KEY`. In Vite, you need to expose this environment variable.

    *   Create a `.env` file in the root directory:
        ```env
        VITE_API_KEY=your_actual_gemini_api_key_here
        ```

    *   Update `vite.config.ts` to define the global constant:
        ```typescript
        import { defineConfig, loadEnv } from 'vite'
        import react from '@vitejs/plugin-react'

        export default defineConfig(({ mode }) => {
          const env = loadEnv(mode, process.cwd(), '');
          return {
            plugins: [react()],
            define: {
              'process.env.API_KEY': JSON.stringify(env.VITE_API_KEY)
            }
          }
        })
        ```

5.  **Setup Tailwind CSS:**
    The provided `index.html` uses a CDN for Tailwind. For a local build, you can keep the CDN link in your `index.html`, or install Tailwind locally following [Tailwind's Vite Guide](https://tailwindcss.com/docs/guides/vite).
    
    *Quick CDN method:* Add this to the `<head>` of your `index.html`:
    ```html
    <script src="https://cdn.tailwindcss.com"></script>
    ```

6.  **Run the Game:**
    ```bash
    npm run dev
    ```
    Open the local URL (usually `http://localhost:5173`) in your browser.

7.  **Grant Permissions:**
    When you click "Start Building", ensure you allow the browser to play audio if required (though primarily visual), and ensure your API key has quota available.

## ⚠️ Note on AI Features
If the AI features (Citizen Creator, Diaries, News) are not working, check your browser console. The project requires a valid API Key and an active internet connection to reach Google's Gemini servers.

---

# SkyMetropolis (Spring City Pro) 中文版

SkyMetropolis 是一个沉浸式的**3D 等距城市建造模拟器**，它将经典的经营模拟机制与"Sims-like"社交模拟相结合，全部由生成式 AI（**Google Gemini**）驱动。

与传统城市建设游戏中的居民只是统计数据不同，SkyMetropolis 中的每个居民都有独特的身份、个性、日常生活和人际关系。他们会去上班，与邻居互动，建立友谊或敌对关系，并对城市政策进行投票。

## 🌟 主要功能

### 🏙️ 城市建设与管理
*   **基础设施：** 建造道路、住宅区、农场、工厂、学校、医院和文化地标。
*   **资源管理：** 平衡金钱、食物、幸福度和技术。管理"伯恩斯财库"企业基金。
*   **动态环境：** 体验完整的昼夜循环、四季变化（春、夏、秋、冬）和动态天气（雨、雪、阳光）。

### 🤖 生成式 AI 集成 (Gemini)
游戏使用 Google Gemini API 作为 AI"地下城主"：
*   **市民创造器：** 根据文字描述或上传的图像生成独特的 3D 市民头像和个性。
*   **动态日记：** 市民撰写每日日记条目，反映他们的活动和城市状况。
*   **社交历史学家：** AI 总结城市的日常集体情绪和事件。
*   **任务与提案：** AI 根据当前城市需求生成动态目标和建设项目提案。

### 🎭 社交模拟
*   **活跃市民：** 居民具有影响其行为和幸福感的特质（例如贪婪、信仰、厌恶工作）。
*   **人际关系：** 市民形成复杂的关系网络。观看他们聊天、争吵或成为最好的朋友。
*   **流行文化宇宙：** 混乱的跨界作品，包含硬编码的"英雄市民"，如**阿宝（功夫熊猫）**、**辛普森一家**、**瑞克和莫蒂**、**亚当斯一家**和 NBA 传奇人物。

### 🎮 互动事件
*   **投票系统：** 家庭对新建设项目进行投票（公投）。
*   **特殊行为：** 观看角色执行独特动画（例如博尔特冲刺、阿宝练功夫、女巫施法）。
*   **灾难与奖励：** 食物短缺、经济繁荣和节日活动。

---

## 🛠️ 技术栈

*   **前端：** React (TypeScript)
*   **3D 引擎：** `react-three-fiber` (Three.js)
*   **AI SDK：** `@google/genai`
*   **样式：** Tailwind CSS

---

## 🚀 本地部署方法

由于该项目依赖于现代 React 和 TypeScript，推荐使用 **Vite** 在本地运行。

### 先决条件
*   **Node.js** (建议 v18 或更高版本)
*   **npm** 或 **yarn**
*   **Google Gemini API 密钥** (在 [aistudio.google.com](https://aistudiocdn.com/google-ai-studio) 获取)

### 分步安装指南

1.  **初始化一个新的 React TypeScript 项目：**
    ```bash
    npm create vite@latest sky-metropolis -- --template react-ts
    cd sky-metropolis
    ```

2.  **安装依赖项：**
    安装 3D 库和 GenAI SDK。
    ```bash
    npm install three @types/three @react-three/fiber @react-three/drei @google/genai
    ```

3.  **组织项目结构：**
    将提供的源文件复制到您的 `src` 文件夹中，保持以下结构：
    ```
    src/
    ├── components/
    │   ├── CitizenCreator.tsx
    │   ├── IsoMap.tsx
    │   ├── StartScreen.tsx
    │   └── UIOverlay.tsx
    ├── services/
    │   └── geminiService.ts
    ├── App.tsx
    ├── constants.tsx
    ├── index.css
    ├── index.tsx  (将 main.tsx 重命名为 index.tsx 或更新 index.html 指向 main.tsx)
    └── types.ts
    ```
    *注意：如果 Vite 创建了 `main.tsx`，您可以将 [index.tsx](file:///c%3A/Users/li/Desktop/spring-city-final/index.tsx) 的内容粘贴到其中。*

4.  **配置 API 密钥：**
    项目使用 `process.env.API_KEY`。在 Vite 中，您需要暴露这个环境变量。

    *   在根目录创建 `.env` 文件：
        ```env
        VITE_API_KEY=your_actual_gemini_api_key_here
        ```

    *   更新 `vite.config.ts` 以定义全局常量：
        ```typescript
        import { defineConfig, loadEnv } from 'vite'
        import react from '@vitejs/plugin-react'

        export default defineConfig(({ mode }) => {
          const env = loadEnv(mode, process.cwd(), '');
          return {
            plugins: [react()],
            define: {
              'process.env.API_KEY': JSON.stringify(env.VITE_API_KEY)
            }
          }
        })
        ```

5.  **设置 Tailwind CSS：**
    提供的 `index.html` 使用 CDN 加载 Tailwind。对于本地构建，您可以保留 index.html 中的 CDN 链接，或者按照 [Tailwind 的 Vite 指南](https://tailwindcss.com/docs/guides/vite)在本地安装 Tailwind。
    
    *快速 CDN 方法：* 在您的 `index.html` 的 `<head>` 中添加：
    ```html
    <script src="https://cdn.tailwindcss.com"></script>
    ```

6.  **运行游戏：**
    ```bash
    npm run dev
    ```
    在浏览器中打开本地 URL（通常是 `http://localhost:5173`）。

7.  **授予权限：**
    当您点击"开始建设"时，确保允许浏览器播放音频（如果需要的话，尽管主要是视觉效果），并确保您的 API 密钥有可用配额。

## ⚠️ AI 功能说明
如果 AI 功能（市民创造器、日记、新闻）无法正常工作，请检查浏览器控制台。该项目需要有效的 API 密钥和活动的互联网连接才能访问 Google 的 Gemini 服务器。

