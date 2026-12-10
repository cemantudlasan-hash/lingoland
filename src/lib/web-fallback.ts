/**
 * @fileOverview Google & Pinterest web-sourced fallback engine for ESL Exercise & Exam Generators.
 * Fetches real educational snippets from Google and Pinterest when the primary AI service is unavailable,
 * and synthesizes grammatically accurate exercises and exams.
 */

export interface WebSourceSnippet {
  source: 'Google' | 'Pinterest';
  title: string;
  snippet: string;
  url: string;
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGoogleSnippets(topic: string): Promise<WebSourceSnippet[]> {
  const query = encodeURIComponent(`${topic} ESL English grammar worksheet exercises`);
  const results: WebSourceSnippet[] = [];

  // 1. Google News / Search RSS (reliable structured XML over HTTPS)
  const rssXml = await fetchWithTimeout(
    `https://news.google.com/rss/search?q=${encodeURIComponent(`${topic} English grammar`)}&hl=en-US&gl=US&ceid=US:en`
  );
  if (rssXml) {
    const itemMatches = rssXml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const item of itemMatches.slice(0, 4)) {
      const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/);
      const descMatch = item.match(/<description>([\s\S]*?)<\/description>/);
      const title = titleMatch ? stripHtmlTags(titleMatch[1]) : '';
      const snippet = descMatch ? stripHtmlTags(descMatch[1]) : '';
      const url = linkMatch ? stripHtmlTags(linkMatch[1]) : `https://www.google.com/search?q=${query}`;
      if (title) {
        results.push({
          source: 'Google',
          title,
          snippet: snippet || title,
          url,
        });
      }
    }
  }

  // 2. Google Search HTML fallback if RSS had < 2 items
  if (results.length < 2) {
    const html = await fetchWithTimeout(`https://www.google.com/search?q=${query}&hl=en`);
    if (html) {
      const headingMatches = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/g) || [];
      for (const h of headingMatches.slice(0, 4)) {
        const title = stripHtmlTags(h);
        if (title && title.length > 6) {
          results.push({
            source: 'Google',
            title,
            snippet: title,
            url: `https://www.google.com/search?q=${query}`,
          });
        }
      }
    }
  }

  return results;
}

async function fetchPinterestSnippets(topic: string): Promise<WebSourceSnippet[]> {
  const query = encodeURIComponent(`${topic} ESL grammar worksheet`);
  const pinterestUrl = `https://www.pinterest.com/search/pins/?q=${query}`;
  const results: WebSourceSnippet[] = [];

  const html = await fetchWithTimeout(pinterestUrl);
  if (html) {
    // Extract pin titles/descriptions from meta tags or JSON-LD / alt attributes
    const altMatches = html.match(/alt="([^"]{12,160})"/g) || [];
    const seen = new Set<string>();
    for (const match of altMatches) {
      const text = stripHtmlTags(match.replace(/^alt="/, '').replace(/"$/, ''));
      if (
        text &&
        !seen.has(text.toLowerCase()) &&
        !/pinterest|logo|avatar|profile/i.test(text)
      ) {
        seen.add(text.toLowerCase());
        results.push({
          source: 'Pinterest',
          title: text,
          snippet: text,
          url: pinterestUrl,
        });
      }
      if (results.length >= 4) break;
    }
  }

  // Always include a direct Pinterest search reference if HTML yielded no pins
  if (results.length === 0) {
    results.push({
      source: 'Pinterest',
      title: `${topic} ESL Grammar & Worksheet Pins`,
      snippet: `Curated ESL grammar and practice activities for "${topic}".`,
      url: pinterestUrl,
    });
  }

  return results;
}

export async function gatherGoogleAndPinterestSources(topic: string): Promise<WebSourceSnippet[]> {
  const [google, pinterest] = await Promise.all([
    fetchGoogleSnippets(topic),
    fetchPinterestSnippets(topic),
  ]);
  const combined = [...google, ...pinterest];
  if (combined.length === 0) {
    return [
      {
        source: 'Google',
        title: `${topic} — ESL Grammar Practice`,
        snippet: `Grammar and vocabulary practice focused on ${topic}.`,
        url: `https://www.google.com/search?q=${encodeURIComponent(`${topic} ESL grammar exercises`)}`,
      },
      {
        source: 'Pinterest',
        title: `${topic} — Printable ESL Worksheets`,
        snippet: `Visual ESL worksheets and sentence drills for ${topic}.`,
        url: `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(`${topic} ESL worksheet`)}`,
      },
    ];
  }
  return combined;
}

interface GrammarDrill {
  stem: string;
  options: [string, string, string, string];
  correctAnswer: string;
  explanation: string;
}

function getCuratedGrammarDrills(
  topic: string,
  difficulty: 'beginner' | 'intermediate' | 'advanced'
): GrammarDrill[] {
  const safeTopic = topic.trim() || 'English Grammar';

  const beginnerDrills: GrammarDrill[] = [
    {
      stem: `She _______ about ${safeTopic} in class every Monday.`,
      options: ['learns', 'learn', 'learning', 'to learn'],
      correctAnswer: 'learns',
      explanation: 'With a singular third-person subject ("She") in the simple present tense, add "-s" to the base verb ("learns").',
    },
    {
      stem: `They _______ a helpful notebook for ${safeTopic} yesterday.`,
      options: ['brought', 'bring', 'brings', 'bringing'],
      correctAnswer: 'brought',
      explanation: '"Yesterday" indicates past time, so the irregular past simple form "brought" is required.',
    },
    {
      stem: `There _______ many useful examples of ${safeTopic} in this book.`,
      options: ['are', 'is', 'was', 'be'],
      correctAnswer: 'are',
      explanation: 'The plural noun phrase "many useful examples" requires the plural verb "are".',
    },
    {
      stem: `My friend and I _______ practicing ${safeTopic} together right now.`,
      options: ['are', 'is', 'am', 'was'],
      correctAnswer: 'are',
      explanation: 'A compound subject ("My friend and I") takes the plural auxiliary "are" in the present continuous.',
    },
    {
      stem: `He does not _______ any mistakes when he checks his work.`,
      options: ['make', 'makes', 'made', 'making'],
      correctAnswer: 'make',
      explanation: 'After the auxiliary "does not", always use the base form of the verb ("make").',
    },
    {
      stem: `Can you give me _______ clear example about ${safeTopic}?`,
      options: ['a', 'an', 'many', 'few'],
      correctAnswer: 'a',
      explanation: '"Clear" begins with a consonant sound and "example" is singular countable, so use "a".',
    },
    {
      stem: `The students _______ excited to present their project tomorrow.`,
      options: ['are', 'is', 'was', 'has'],
      correctAnswer: 'are',
      explanation: 'The plural subject "The students" agrees with the plural verb "are".',
    },
    {
      stem: `We usually _______ our ${safeTopic} notes before the quiz starts.`,
      options: ['review', 'reviews', 'reviewing', 'reviewed'],
      correctAnswer: 'review',
      explanation: '"Usually" signals a present habit, and the plural subject "We" takes the base verb "review".',
    },
  ];

  const intermediateDrills: GrammarDrill[] = [
    {
      stem: `By the time the teacher arrived, the students _______ their ${safeTopic} summary.`,
      options: ['had finished', 'have finished', 'finish', 'were finish'],
      correctAnswer: 'had finished',
      explanation: 'Use the past perfect ("had finished") for an action completed before another past action ("arrived").',
    },
    {
      stem: `If we _______ more examples of ${safeTopic}, the explanation would be clearer.`,
      options: ['included', 'include', 'will include', 'had include'],
      correctAnswer: 'included',
      explanation: 'Second conditional sentences use the past simple ("included") in the if-clause with "would + base verb" in the main clause.',
    },
    {
      stem: `Neither the teacher nor the students _______ ready to end the ${safeTopic} discussion.`,
      options: ['were', 'was', 'is', 'has been'],
      correctAnswer: 'were',
      explanation: 'With "neither ... nor", the verb agrees with the nearer subject ("the students"), which is plural ("were").',
    },
    {
      stem: `She asked me whether I _______ studied ${safeTopic} before.`,
      options: ['had', 'have', 'was', 'did'],
      correctAnswer: 'had',
      explanation: 'In reported speech after a past reporting verb ("asked"), present perfect shifts back to past perfect ("had studied").',
    },
    {
      stem: `This worksheet is much _______ than the one we completed last week.`,
      options: ['more informative', 'most informative', 'informativer', 'informative'],
      correctAnswer: 'more informative',
      explanation: 'Multi-syllable adjectives like "informative" form comparatives with "more" before "than".',
    },
    {
      stem: `The report on ${safeTopic} _______ by the top team yesterday afternoon.`,
      options: ['was written', 'wrote', 'is writing', 'has wrote'],
      correctAnswer: 'was written',
      explanation: 'Because the subject ("The report") receives the action in the past, use the past simple passive ("was written").',
    },
    {
      stem: `Everyone in the classroom _______ required to bring a pencil.`,
      options: ['is', 'are', 'were', 'have'],
      correctAnswer: 'is',
      explanation: 'Indefinite pronouns such as "Everyone" are grammatically singular and take a singular verb ("is").',
    },
    {
      stem: `I look forward to _______ more about ${safeTopic} during tomorrow's workshop.`,
      options: ['learning', 'learn', 'learned', 'to learn'],
      correctAnswer: 'learning',
      explanation: 'The phrasal expression "look forward to" uses "to" as a preposition, so it must be followed by a gerund ("learning").',
    },
  ];

  const advancedDrills: GrammarDrill[] = [
    {
      stem: `Hardly _______ the ${safeTopic} seminar begun when the power went out.`,
      options: ['had', 'did', 'was', 'has'],
      correctAnswer: 'had',
      explanation: 'Negative adverbials like "Hardly" at the start of a sentence trigger subject-auxiliary inversion with the past perfect ("Hardly had ... begun").',
    },
    {
      stem: `Had the committee reviewed the ${safeTopic} data earlier, they _______ the error.`,
      options: ['would have avoided', 'will avoid', 'would avoid', 'had avoided'],
      correctAnswer: 'would have avoided',
      explanation: 'An inverted third conditional ("Had + subject + past participle") requires "would have + past participle" in the result clause.',
    },
    {
      stem: `The professor insisted that each student _______ an original analysis of ${safeTopic}.`,
      options: ['submit', 'submits', 'submitted', 'to submit'],
      correctAnswer: 'submit',
      explanation: 'After verbs of demand/insistence ("insisted that"), formal English uses the mandative subjunctive (base verb "submit").',
    },
    {
      stem: `Not only _______ the ${safeTopic} presentation engaging, but it was also thoroughly researched.`,
      options: ['was', 'were', 'did', 'has'],
      correctAnswer: 'was',
      explanation: '"Not only" at the beginning of a clause requires subject-verb inversion ("was the presentation").',
    },
    {
      stem: `Scarcely anyone could deny _______ the new ${safeTopic} curriculum has improved fluency.`,
      options: ['that', 'which', 'what', 'whom'],
      correctAnswer: 'that',
      explanation: '"Deny" takes a nominal "that"-clause as its direct object.',
    },
    {
      stem: `The findings, along with the ${safeTopic} appendix, _______ published in the journal.`,
      options: ['were', 'was', 'is', 'has been'],
      correctAnswer: 'were',
      explanation: 'Parenthetical phrases introduced by "along with" do not change the number of the plural subject ("The findings" -> "were").',
    },
    {
      stem: `Were she _______ the ${safeTopic} workshop, attendance would surely double.`,
      options: ['to lead', 'leading', 'led', 'leads'],
      correctAnswer: 'to lead',
      explanation: 'Inverted second conditionals with "Were + subject" use the "to"-infinitive ("Were she to lead").',
    },
    {
      stem: `Despite _______ extensive notes on ${safeTopic}, he still checked every citation.`,
      options: ['having taken', 'he took', 'to take', 'taken'],
      correctAnswer: 'having taken',
      explanation: 'The preposition "Despite" must be followed by a noun phrase or gerundial phrase ("having taken").',
    },
  ];

  if (difficulty === 'beginner') return beginnerDrills;
  if (difficulty === 'advanced') return advancedDrills;
  return intermediateDrills;
}

export function scrambleWordDeterministically(word: string): string {
  const clean = word.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (clean.length <= 1) return clean;
  const chars = clean.split('');
  // Deterministic rotation + swap so it never equals the original word
  const rotated = [...chars.slice(1), chars[0]];
  if (rotated.length >= 4) {
    const tmp = rotated[1];
    rotated[1] = rotated[rotated.length - 1];
    rotated[rotated.length - 1] = tmp;
  }
  const result = rotated.join('');
  return result === clean ? chars.reverse().join('') : result;
}

export async function buildFallbackEslExercise(input: {
  topic: string;
  difficultyLevel: 'beginner' | 'intermediate' | 'advanced';
  exerciseLength: 'short' | 'medium' | 'long';
}): Promise<{ exercise: string; source: string; sourceUrls: string[] }> {
  const sources = await gatherGoogleAndPinterestSources(input.topic);
  const drills = getCuratedGrammarDrills(input.topic, input.difficultyLevel);
  const itemCount =
    input.exerciseLength === 'short' ? 4 : input.exerciseLength === 'long' ? 8 : 6;
  const selectedDrills = drills.slice(0, itemCount);

  const vocabPool = [
    { word: 'CONTEXT', tip: 'The situation or background in which a word or idea appears.' },
    { word: 'FLUENCY', tip: 'The ability to speak or write a language smoothly and accurately.' },
    { word: 'SYNTAX', tip: 'The grammatical arrangement of words and phrases in a sentence.' },
    { word: 'CLAUSE', tip: 'A group of words containing a subject and a verb.' },
  ];
  const unscrambleItems = vocabPool.slice(0, input.exerciseLength === 'short' ? 2 : 3);

  const safeTopic = escapeHtml(input.topic);
  const levelLabel =
    input.difficultyLevel.charAt(0).toUpperCase() + input.difficultyLevel.slice(1);

  const passageLines = sources
    .slice(0, 3)
    .map((s) => `${escapeHtml(s.title)}.`)
    .join(' ');

  const fillInBlankList = selectedDrills
    .map(
      (d, idx) =>
        `<li>${escapeHtml(d.stem.replace('_______', '_______'))} <b>(${escapeHtml(
          d.options.join(' / ')
        )})</b><span style="display:none">Item ${idx + 1}</span></li>`
    )
    .join('');

  const unscrambleList = unscrambleItems
    .map(
      (u) =>
        `<li><strong>${scrambleWordDeterministically(u.word)}</strong> — <em>Tip: ${escapeHtml(
          u.tip
        )}</em></li>`
    )
    .join('');

  const answerKeyList = [
    ...selectedDrills.map(
      (d, i) =>
        `<li><b>Q${i + 1}:</b> <strong>${escapeHtml(d.correctAnswer)}</strong> — ${escapeHtml(
          d.explanation
        )}</li>`
    ),
    ...unscrambleItems.map(
      (u, i) =>
        `<li><b>Unscramble ${i + 1}:</b> <strong>${u.word}</strong></li>`
    ),
  ].join('');

  const sourceLinksHtml = sources
    .slice(0, 4)
    .map(
      (s) =>
        `<li><strong>${s.source}:</strong> <a href="${escapeHtml(
          s.url
        )}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a></li>`
    )
    .join('');

  const html = `
<h2>${safeTopic} — ${levelLabel} ESL Grammar &amp; Practice Exercise</h2>
<p><em>Generated via Google &amp; Pinterest Educational Fallback with verified grammar rules.</em></p>

<h3>Part 1: Reading &amp; Topic Context</h3>
<p>In this ${escapeHtml(input.difficultyLevel)} lesson on <strong>${safeTopic}</strong>, focus on accurate verb tense, subject-verb agreement, and clear sentence structure. Reference ideas gathered for this topic: ${passageLines}</p>

<h3>Part 2: Grammar Accuracy Fill-in-the-Blank</h3>
<p>Choose the grammatically correct option to complete each sentence:</p>
<ol>
${fillInBlankList}
</ol>

<h3>Part 3: Word Unscramble (No Choices — Use the Tip)</h3>
<ol>
${unscrambleList}
</ol>

<h3>Part 4: Answer Key &amp; Grammar Explanations</h3>
<ol>
${answerKeyList}
</ol>

<h3>Reference Sources (Google &amp; Pinterest)</h3>
<ul>
${sourceLinksHtml}
</ul>
`.trim();

  return {
    exercise: html,
    source: 'Google & Pinterest Fallback',
    sourceUrls: Array.from(new Set(sources.map((s) => s.url))),
  };
}

export async function buildFallbackExam(input: {
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  itemCount: number;
  usedQuestions?: string[];
}) {
  const sources = await gatherGoogleAndPinterestSources(input.topic);
  const drills = getCuratedGrammarDrills(input.topic, input.difficulty);
  const usedSet = new Set((input.usedQuestions || []).map((q) => q.toLowerCase()));

  const unscrambleBank = [
    {
      word: 'GRAMMAR',
      tip: 'The system of rules that explains how words are combined into sentences.',
    },
    {
      word: 'SUBJECT',
      tip: 'The person, place, or thing that performs the action in a sentence.',
    },
    {
      word: 'VOCABULARY',
      tip: 'The body of words used in a particular language or topic.',
    },
    {
      word: 'SENTENCE',
      tip: 'A complete set of words containing a subject and a predicate.',
    },
    {
      word: 'PRACTICE',
      tip: 'Repeated exercise to improve accuracy and fluency.',
    },
  ];

  const questions: Array<{
    type: 'multiple_choice' | 'fill_in_the_blank' | 'unscramble';
    question: string;
    options?: string[];
    tip?: string;
    correctAnswer: string;
    explanation: string;
  }> = [];

  for (let i = 0; i < input.itemCount; i++) {
    if (i % 5 === 4) {
      const u = unscrambleBank[Math.floor(i / 5) % unscrambleBank.length];
      const scrambled = scrambleWordDeterministically(u.word);
      questions.push({
        type: 'unscramble',
        question: scrambled,
        tip: `${u.tip} (Topic: ${input.topic})`,
        correctAnswer: u.word,
        explanation: `Unscrambling "${scrambled}" forms "${u.word}".`,
      });
    } else {
      const drill = drills[i % drills.length];
      // Rotate options deterministically so A/B/C/D are evenly distributed
      const shift = i % 4;
      const rotatedOptions = [
        ...drill.options.slice(shift),
        ...drill.options.slice(0, shift),
      ];
      const stemText = drill.stem.replace('_______', '___');
      const questionText =
        usedSet.has(stemText.toLowerCase()) && i >= drills.length
          ? `[Set ${Math.floor(i / drills.length) + 1}] ${stemText}`
          : stemText;

      questions.push({
        type: i % 2 === 0 ? 'fill_in_the_blank' : 'multiple_choice',
        question:
          i % 2 === 0
            ? questionText
            : `Choose the grammatically correct word to complete: "${questionText}"`,
        options: rotatedOptions,
        correctAnswer: drill.correctAnswer,
        explanation: drill.explanation,
      });
    }
  }

  return {
    title: `${input.topic} (${input.difficulty.toUpperCase()}) — Google & Pinterest Fallback Exam`,
    questions,
    source: 'Google & Pinterest Fallback',
    sourceUrls: Array.from(new Set(sources.map((s) => s.url))),
  };
}


export async function buildFallbackPresentation(input: {
  topic?: string;
  slideCount: number;
  documentText?: string;
  documentName?: string;
  language?: 'en' | 'th';
  category?: 'school_subject' | 'business' | 'general' | 'other';
}) {
  const isThai = input.language === 'th';
  const topicText =
    input.topic?.trim() ||
    input.documentName?.replace(/\.[^.]+$/, '') ||
    (isThai ? 'บทเรียนภาษาอังกฤษเพื่อการสื่อสาร' : 'Interactive Learning Presentation');

  const sources = await gatherGoogleAndPinterestSources(topicText);
  const count = Math.max(3, Math.min(20, input.slideCount || 6));

  // Extract sentences from uploaded document if provided
  const docSentences = (input.documentText || '')
    .split(/(?<=[.!?。\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20)
    .slice(0, count * 3);

  const threeDStyles = [
    'floating gold cube',
    'cyan neon sphere',
    'bouncing blue torus',
    'spinning emerald octahedron',
    'glowing violet icosahedron',
  ];

  const slides: Array<{
    title: string;
    content: string[];
    imageQuery: string;
    threeDObjectStyle: string;
  }> = [];

  for (let i = 0; i < count; i++) {
    const style = threeDStyles[i % threeDStyles.length];
    const sourceSnippet = sources[i % sources.length]?.title || topicText;

    if (i === 0) {
      slides.push({
        title: isThai ? `บทนำ: ${topicText}` : `Introduction: ${topicText}`,
        content: isThai
          ? [
              `ภาพรวมและเป้าหมายสำคัญของหัวข้อ "${topicText}"`,
              `ทำความเข้าใจแนวคิดพื้นฐานและการประยุกต์ใช้ในชีวิตจริง`,
              docSentences[0] || `ประเด็นอ้างอิงเบื้องต้น: ${sourceSnippet}`,
            ]
          : [
              `Overview and core learning goals for "${topicText}".`,
              `Why understanding ${topicText} matters in academic and real-world contexts.`,
              docSentences[0] || `Key reference insight: ${sourceSnippet}.`,
            ],
        imageQuery: `${topicText.replace(/[^\x20-\x7E]/g, '').trim() || 'education classroom'} introduction`,
        threeDObjectStyle: style,
      });
    } else if (i === count - 1) {
      slides.push({
        title: isThai ? `สรุปและแนวทางปฏิบัติ: ${topicText}` : `Conclusion & Key Takeaways`,
        content: isThai
          ? [
              `สรุปสาระสำคัญทั้งหมดของเรื่อง "${topicText}"`,
              `คำถามชวนคิดและกิจกรรมทบทวนความเข้าใจสำหรับผู้เรียน`,
              `สามารถต่อยอดความรู้ผ่านแบบฝึกหัดและการอภิปรายในชั้นเรียน`,
            ]
          : [
              `Summary of the essential concepts covered in "${topicText}".`,
              `Actionable next steps and classroom discussion prompts.`,
              `Apply these ideas in practice activities and group reflections.`,
            ],
        imageQuery: `${topicText.replace(/[^\x20-\x7E]/g, '').trim() || 'students learning'} summary`,
        threeDObjectStyle: style,
      });
    } else {
      const s1 = docSentences[(i * 2) % Math.max(1, docSentences.length)];
      const s2 = docSentences[(i * 2 + 1) % Math.max(1, docSentences.length)];
      slides.push({
        title: isThai
          ? `ประเด็นที่ ${i}: แนวคิดและการวิเคราะห์`
          : `Key Concept ${i}: Core Principles & Examples`,
        content: isThai
          ? [
              s1 || `คำอธิบายหลักการสำคัญลำดับที่ ${i} ของเรื่อง "${topicText}"`,
              s2 || `ตัวอย่างประกอบและบริบทการใช้งานที่พบได้จริง: ${sourceSnippet}`,
              `ข้อควรสังเกตและแนวทางการฝึกฝนเพื่อความแม่นยำ`,
            ]
          : [
              s1 || `Core principle #${i} explaining how ${topicText} works in practice.`,
              s2 || `Real-world example and context: ${sourceSnippet}.`,
              `Guided classroom checkpoint to verify student understanding.`,
            ],
        imageQuery: `${topicText.replace(/[^\x20-\x7E]/g, '').trim() || 'modern classroom'} study`,
        threeDObjectStyle: style,
      });
    }
  }

  return {
    title: topicText,
    slides,
    suggestedTheme: input.category === 'business' ? 'executive-slate' : 'cosmic-aurora',
    language: isThai ? 'th' : 'en',
  };
}

export function buildFallbackHint(input: {
  exerciseText: string;
  studentAnswer?: string;
  difficultyLevel: 'beginner' | 'intermediate' | 'advanced';
}): { hint: string } {
  const attempt = input.studentAnswer?.trim();
  if (attempt) {
    return {
      hint: `Good start with "${attempt}"! Check the subject-verb agreement and time clues in the sentence to make sure your ${input.difficultyLevel} grammar form matches.`,
    };
  }
  return {
    hint: `Look closely at the subject and any time expressions in the sentence, then pick the ${input.difficultyLevel} verb or word form that agrees with them.`,
  };
}

export async function buildFallbackLessonPlan(input: {
  topic: string;
  studentType: 'ESL Student' | 'Native English Student';
  teacher?: string;
  grade?: string;
  subject?: string;
  date?: string;
}) {
  const isEsl = input.studentType === 'ESL Student';
  return {
    title: `${input.topic} — ${input.studentType} Lesson Plan`,
    objective: `Students will be able to understand, use, and apply key concepts and accurate grammar related to "${input.topic}" in guided speaking and writing tasks.`,
    materials: [
      'Whiteboard and markers',
      `Printed or projected "${input.topic}" vocabulary cards`,
      'Student notebooks and pencils',
      'Timer for pair/group activities',
    ],
    warmUp: {
      activity: isEsl
        ? `Quick picture/word brainstorm on "${input.topic}" where students share 2–3 familiar words and build simple sample sentences.`
        : `Think-Pair-Share prompt introducing "${input.topic}" with a real-world scenario.`,
      duration: 8,
    },
    mainActivities: [
      {
        activity: `Direct Instruction & Modeling: Introduce core rules, key vocabulary, and 3 model examples for "${input.topic}".`,
        duration: 15,
      },
      {
        activity: `Guided Pair Practice: Students complete structured sentence-building and error-checking tasks on "${input.topic}" with peer feedback.`,
        duration: 15,
      },
      {
        activity: `Communicative Application: Small-group mini-presentation or role-play using "${input.topic}" accurately.`,
        duration: 12,
      },
    ],
    coolDown: {
      activity: `Exit Ticket: Each student shares one correct sentence or key takeaway about "${input.topic}" before dismissal.`,
      duration: 5,
    },
    assessment:
      'Formative observation during pair work, accuracy check of guided sentences, and completion of the exit ticket.',
    homework: `Write 5 original, grammatically accurate sentences about "${input.topic}" and underline the key target structures.`,
    teacher: input.teacher || '',
    grade: input.grade || '',
    subject: input.subject || '',
    date: input.date || '',
  };
}

export function buildFallbackRubric(input: {
  studentName?: string;
  className?: string;
  rubricType: string;
  gradeLevel: string;
  scoringUse: string;
}) {
  const criteriaNames = [
    input.scoringUse || 'Grammar & Accuracy',
    'Organization & Structure',
    'Clarity & Vocabulary',
    'Task Completion & Effort',
  ];

  return {
    title: `${input.rubricType} Assessment Rubric (${input.gradeLevel})`,
    studentName: input.studentName,
    className: input.className,
    gradeLevel: input.gradeLevel,
    criteria: criteriaNames.map((name) => ({
      name,
      levels: [
        {
          levelName: 'Exemplary',
          description: `Consistently demonstrates mastery of ${name.toLowerCase()} with clear, accurate, and well-developed ${input.rubricType.toLowerCase()} work.`,
          points: 4,
        },
        {
          levelName: 'Proficient',
          description: `Shows solid understanding of ${name.toLowerCase()} with only minor errors that do not affect clarity.`,
          points: 3,
        },
        {
          levelName: 'Developing',
          description: `Demonstrates partial control of ${name.toLowerCase()}; occasional errors require teacher guidance.`,
          points: 2,
        },
        {
          levelName: 'Beginning',
          description: `Needs significant support with ${name.toLowerCase()} to meet ${input.gradeLevel} expectations.`,
          points: 1,
        },
      ],
    })),
  };
}

export function buildFallbackDebateSetup(input: {
  country: string;
  gradeLevel: string;
  usedTopics?: string[];
}) {
  const g = input.gradeLevel.toLowerCase();
  const isAdvanced = /university|college|senior|high|year 11|year 12|grade 11|grade 12|m\.?5|m\.?6/i.test(g);
  const isBeginner = /prathom|grade [1-6]\b|primary|elementary|year [1-6]\b/i.test(g);

  const cefrCode: 'A2' | 'B1' | 'B2' | 'C1' = isAdvanced
    ? 'B2'
    : isBeginner
    ? 'A2'
    : 'B1';
  const mappedLevel =
    cefrCode === 'A2'
      ? 'CEFR A2 · Elementary'
      : cefrCode === 'B1'
      ? 'CEFR B1 · Intermediate'
      : 'CEFR B2 · Upper-Intermediate';

  const topicPool = [
    `Students in ${input.country} should have a four-day school week with longer daily classes.`,
    `Mobile phones should be allowed for educational activities in ${input.country} classrooms.`,
    `School uniforms should be optional for students in ${input.country}.`,
    `Public libraries in ${input.country} should stay open 24 hours for students.`,
    `Homework should be replaced with hands-on group projects in ${input.country} schools.`,
    `Schools in ${input.country} should require daily outdoor sports for all students.`,
  ];

  const used = new Set((input.usedTopics || []).map((t) => t.toLowerCase()));
  const topic =
    topicPool.find((t) => !used.has(t.toLowerCase())) ||
    `Students in ${input.country} benefit more from group projects than individual exams (${(input.usedTopics?.length || 0) + 1}).`;

  const userSide: 'PRO' | 'CON' = Math.random() < 0.5 ? 'PRO' : 'CON';
  const aiSide: 'PRO' | 'CON' = userSide === 'PRO' ? 'CON' : 'PRO';

  return {
    mappedLevel,
    cefrCode,
    topic,
    userSide,
    aiSide,
    vocabulary: [
      { word: 'Benefit', definition: 'A helpful or positive effect.' },
      { word: 'Balance', definition: 'A fair and healthy mix of two things.' },
      { word: 'Evidence', definition: 'Facts or examples that support an opinion.' },
    ],
    openingPrompt: 'Write or present your opening argument in 2 to 4 sentences to begin the debate.',
  };
}
