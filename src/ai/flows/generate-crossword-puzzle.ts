
'use server';

import { ai } from '@/ai/genkit';
import {
  GenerateCrosswordInputSchema,
  CrosswordDataSchemaForAI,
  type GenerateCrosswordInput,
  type CrosswordData,
  type Clue,
} from '@/ai/flows/schemas/crossword-schema';
import { z } from 'zod';

const generateCrosswordPuzzleFlow = ai.defineFlow(
  {
    name: 'generateCrosswordPuzzleFlow',
    inputSchema: GenerateCrosswordInputSchema,
    outputSchema: z.object({
        theme: z.string(),
        clues: z.array(z.object({
            clue: z.string(),
            answer: z.string(),
            direction: z.enum(['across', 'down']),
            row: z.number(),
            col: z.number(),
            number: z.number(),
        }))
    }),
  },
  async (input) => {
    for (let i = 0; i < 3; i++) { // Retry up to 3 times
      try {
        const prompt = `You are an expert puzzle maker for ESL students. Generate a complete, interconnected crossword puzzle based on the following criteria.

                Difficulty: ${input.difficulty}
                ${input.theme ? `Theme: ${input.theme}` : ''}

                Rules:
                1. All words MUST intersect with at least one other word. Do not return words that stand alone.
                2. The clues and answers must be appropriate for the specified difficulty level.
                3. Answers must be single words without spaces or hyphens.
                4. Provide between 5 and 10 clues in total, balanced between 'across' and 'down'.

                ${input.usedAnswers && input.usedAnswers.length > 0 ? `IMPORTANT: Do not use any of the following words as answers:\n- ${input.usedAnswers.join('\n- ')}` : ''}
            `;

        const { output } = await ai.generate({
            model: 'googleai/gemini-2.5-flash',
            prompt,

            output: {
                schema: CrosswordDataSchemaForAI
            }
        });

        if (!output || !output.clues || output.clues.length < 5) {
          console.error("AI returned too few clues.");
          continue; // Retry
        }

        const wordsToPlace = output.clues.map(c => ({ answer: c.answer.toUpperCase(), direction: c.direction, clue: c.clue }));
        
        const { grid, placedClues, allWordsPlaced } = buildGrid(wordsToPlace);

        if (!placedClues || !allWordsPlaced || grid.length === 0) {
            console.error("Failed to construct a valid interconnected grid from the AI's words.");
            continue; // Retry
        }

        return {
          theme: output.theme,
          clues: placedClues,
          grid: grid, // This is not in the schema but useful for client
        } as any; // Cast as any because grid is not in the output schema

      } catch (error) {
        console.error(`Attempt ${i + 1} failed:`, error);
        if (i === 2) { // Last attempt failed
          throw new Error('The AI failed to generate a valid crossword puzzle after multiple attempts. Please try again.');
        }
      }
    }
    throw new Error('The AI failed to generate a crossword puzzle.');
  }
);


function buildGrid(words: { answer: string; direction: 'across' | 'down'; clue: string }[]): {
  grid: (string | null)[][];
  placedClues: Clue[] | null;
  allWordsPlaced: boolean;
} {
  const gridSize = 25; // Increased grid size for more placement options
  let bestGrid: (string | null)[][] | null = null;
  let bestPlacedClues: Clue[] | null = null;
  let maxPlacedWords = 0;

  for (let attempt = 0; attempt < 50; attempt++) {
    const grid: (string | null)[][] = Array(gridSize).fill(null).map(() => Array(gridSize).fill(null));
    const currentPlacedClues: { clue: string; answer: string; direction: 'across' | 'down'; row: number; col: number; number: number }[] = [];
    const availableWords = shuffleArray(words);
    
    // Place the first word (longest is often a good anchor)
    const firstWord = availableWords.pop();
    if (!firstWord) continue;
    
    const startRow = Math.floor(gridSize / 2);
    const startCol = Math.floor(gridSize / 2) - Math.floor(firstWord.answer.length / 2);
    placeWord(grid, firstWord.answer, startRow, startCol, 'across');
    currentPlacedClues.push({ ...firstWord, row: startRow, col: startCol, direction: 'across', number: 0 });

    let placedCount = 1;
    let wordPlacedInIteration;
    do {
      wordPlacedInIteration = false;
      for (let i = availableWords.length - 1; i >= 0; i--) {
        const wordData = availableWords[i];
        let placed = false;
        
        // Try to place this word by intersecting with already placed words
        for (const placedWord of currentPlacedClues) {
          for (let j = 0; j < wordData.answer.length; j++) {
            const charToMatch = wordData.answer[j];
            const intersectIndex = placedWord.answer.indexOf(charToMatch);
            
            if (intersectIndex !== -1) {
              let newRow, newCol, newDirection: 'across' | 'down';
              if (placedWord.direction === 'across') {
                newDirection = 'down';
                newRow = placedWord.row - j;
                newCol = placedWord.col + intersectIndex;
              } else {
                newDirection = 'across';
                newRow = placedWord.row + intersectIndex;
                newCol = placedWord.col - j;
              }
              
              if (canPlace(grid, wordData.answer, newRow, newCol, newDirection)) {
                placeWord(grid, wordData.answer, newRow, newCol, newDirection);
                currentPlacedClues.push({ ...wordData, row: newRow, col: newCol, direction: newDirection, number: 0 });
                availableWords.splice(i, 1);
                placedCount++;
                wordPlacedInIteration = true;
                placed = true;
                break; // Word placed, move to next word
              }
            }
          }
          if (placed) break; // Word placed, move to next word
        }
      }
    } while (wordPlacedInIteration);

    if (placedCount > maxPlacedWords) {
      maxPlacedWords = placedCount;
      bestGrid = grid;
      bestPlacedClues = currentPlacedClues;
    }
    
    if (maxPlacedWords === words.length) {
      break; // All words placed successfully
    }
  }

  if (!bestGrid || !bestPlacedClues) {
    return { grid: [], placedClues: null, allWordsPlaced: false };
  }

  // Trim grid and re-calculate positions and numbers
  let minR = gridSize, maxR = -1, minC = gridSize, maxC = -1;
  for(let r = 0; r < gridSize; r++) {
    for(let c = 0; c < gridSize; c++) {
      if(bestGrid[r][c] !== null) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }

  if(minR > maxR) return { grid: [], placedClues: null, allWordsPlaced: false };

  const trimmedGrid = bestGrid.slice(minR, maxR + 1).map(row => row.slice(minC, maxC + 1));
  
  const finalClues = bestPlacedClues
    .filter(clue => {
      // Ensure the clue is part of the successfully placed words
      const wordOnGrid = getWordFromGrid(trimmedGrid, clue.row - minR, clue.col - minC, clue.direction, clue.answer.length);
      return wordOnGrid === clue.answer;
    })
    .map(clue => ({...clue, row: clue.row - minR, col: clue.col - minC }));
  
  // Assign clue numbers
  const clueMap: { [key: string]: number } = {};
  let clueCounter = 1;
  finalClues.sort((a,b) => a.row - b.row || a.col - b.col).forEach(clue => {
      const key = `${clue.row}-${clue.col}`;
      if (!clueMap[key]) {
          clueMap[key] = clueCounter++;
      }
      clue.number = clueMap[key];
  });


  return { grid: trimmedGrid, placedClues: finalClues, allWordsPlaced: maxPlacedWords === words.length };
}


function getWordFromGrid(grid: (string | null)[][], row: number, col: number, dir: 'across' | 'down', len: number): string {
    let word = '';
    if (dir === 'across') {
        for (let i = 0; i < len; i++) word += grid[row]?.[col + i] || ' ';
    } else {
        for (let i = 0; i < len; i++) word += grid[row + i]?.[col] || ' ';
    }
    return word;
}


function placeWord(grid: (string | null)[][], word: string, row: number, col: number, dir: 'across' | 'down') {
  if (dir === 'across') {
    for (let i = 0; i < word.length; i++) grid[row][col + i] = word[i];
  } else {
    for (let i = 0; i < word.length; i++) grid[row + i][col] = word[i];
  }
}

function canPlace(grid: (string | null)[][], word: string, row: number, col: number, dir: 'across' | 'down'): boolean {
  if (row < 0 || col < 0) return false;

  if (dir === 'across') {
    if (col + word.length > grid[0].length) return false;
    // Check for word boundary before and after
    if ( (col > 0 && grid[row][col - 1] !== null) || (col + word.length < grid[0].length && grid[row][col + word.length] !== null) ) return false;
    
    for (let i = 0; i < word.length; i++) {
      if (grid[row][col + i] !== null && grid[row][col + i] !== word[i]) return false; // Overlap conflict
      if (grid[row][col + i] === null) {
          // Check for parallel words
          if ( (row > 0 && grid[row - 1][col + i] !== null) || (row < grid.length - 1 && grid[row + 1][col + i] !== null) ) return false;
      }
    }
  } else { // down
    if (row + word.length > grid.length) return false;
    if ( (row > 0 && grid[row - 1][col] !== null) || (row + word.length < grid.length && grid[row + word.length][col] !== null) ) return false;

    for (let i = 0; i < word.length; i++) {
      if (grid[row + i][col] !== null && grid[row + i][col] !== word[i]) return false;
       if (grid[row + i][col] === null) {
          if ( (col > 0 && grid[row + i][col - 1] !== null) || (col < grid[0].length - 1 && grid[row + i][col + 1] !== null) ) return false;
      }
    }
  }
  
  // At least one intersection is required
  let intersects = false;
  for (let i = 0; i < word.length; i++) {
      if (dir === 'across' && grid[row][col+i] === word[i]) { intersects = true; break; }
      if (dir === 'down' && grid[row+i][col] === word[i]) { intersects = true; break; }
  }

  return intersects;
}

function shuffleArray<T>(array: T[]): T[] {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}


type CrosswordEntry = { answer: string; clue: string };

const THEME_WORD_BANKS: Record<string, CrosswordEntry[]> = {
  "General Knowledge": [
    { answer: "PLANET", clue: "A large celestial body orbiting a star, such as Earth." },
    { answer: "OCEAN", clue: "A vast body of salt water covering most of Earth." },
    { answer: "RIVER", clue: "A large natural stream of water flowing to the sea." },
    { answer: "COMPASS", clue: "A navigation instrument that always points north." },
    { answer: "LIBRARY", clue: "A building or room filled with books for reading or borrowing." },
    { answer: "CALENDAR", clue: "A chart showing days, weeks, and months of the year." },
    { answer: "BRIDGE", clue: "A structure built to cross over a river or road." },
    { answer: "ISLAND", clue: "A piece of land completely surrounded by water." },
    { answer: "DESERT", clue: "A dry, sandy region with very little rainfall." },
    { answer: "VOLCANO", clue: "A mountain that can erupt with lava and ash." },
    { answer: "MUSEUM", clue: "A place where historical or artistic objects are displayed." },
    { answer: "GALAXY", clue: "A huge system of billions of stars held together by gravity." },
    { answer: "ANCHOR", clue: "A heavy metal object dropped from a ship to keep it in place." },
    { answer: "LANTERN", clue: "A portable lamp with a protective glass case." },
    { answer: "HORIZON", clue: "The line where the earth or sea seems to meet the sky." },
    { answer: "DIAMOND", clue: "The hardest naturally occurring mineral and precious gem." },
    { answer: "MIRROR", clue: "A smooth glass surface that reflects a clear image." },
    { answer: "CLOCK", clue: "A device used to measure and display the time of day." },
    { answer: "CASTLE", clue: "A large fortified stone building from medieval times." },
    { answer: "FOREST", clue: "A large area densely covered with trees and wildlife." },
    { answer: "HARBOR", clue: "A sheltered area of water where ships dock safely." },
    { answer: "SHADOW", clue: "A dark shape cast on a surface when light is blocked." },
    { answer: "TROPHY", clue: "A cup or award given for winning a competition." },
    { answer: "TUNNEL", clue: "An underground passage dug through a hill or under water." },
  ],
  "Animals": [
    { answer: "ELEPHANT", clue: "The largest land mammal, known for its long trunk." },
    { answer: "PENGUIN", clue: "A black-and-white flightless bird that swims in cold seas." },
    { answer: "DOLPHIN", clue: "An intelligent marine mammal known for leaping and clicking." },
    { answer: "GIRAFFE", clue: "The tallest living animal with a very long neck." },
    { answer: "OCTOPUS", clue: "A clever sea creature with eight arms and three hearts." },
    { answer: "CHEETAH", clue: "The fastest land animal in the world." },
    { answer: "KANGAROO", clue: "An Australian marsupial that hops and carries joeys in a pouch." },
    { answer: "PANTHER", clue: "A dark-coated big cat known for stealth." },
    { answer: "LEOPARD", clue: "A spotted wild cat that often climbs trees." },
    { answer: "TURTLE", clue: "A slow-moving reptile protected by a hard shell." },
    { answer: "FALCON", clue: "A swift bird of prey with sharp vision." },
    { answer: "MONKEY", clue: "A playful primate that swings through trees." },
    { answer: "WALRUS", clue: "An Arctic marine mammal with two long ivory tusks." },
    { answer: "ZEBRA", clue: "An African horse-like animal with black and white stripes." },
    { answer: "PARROT", clue: "A colorful tropical bird able to mimic human speech." },
    { answer: "BADGER", clue: "A burrowing nocturnal mammal with a striped face." },
    { answer: "CAMEL", clue: "A desert animal known for storing fat in humps." },
    { answer: "SALMON", clue: "A fish that swims upstream from the ocean to lay eggs." },
    { answer: "LIZARD", clue: "A scaly reptile, many of which can regrow their tails." },
    { answer: "RABBIT", clue: "A small hopping mammal with long ears." },
    { answer: "TIGER", clue: "A large striped big cat native to Asia." },
    { answer: "SPIDER", clue: "An eight-legged arachnid that spins silk webs." },
  ],
  "Food & Cooking": [
    { answer: "PANCAKE", clue: "A flat, round breakfast cake cooked on a griddle." },
    { answer: "NOODLE", clue: "A long, thin strip of pasta boiled in water or broth." },
    { answer: "TOMATO", clue: "A juicy red fruit commonly used as a vegetable in sauces." },
    { answer: "CHEESE", clue: "A dairy food made from pressed curds of milk." },
    { answer: "GARLIC", clue: "A pungent bulb used to add strong flavor to dishes." },
    { answer: "PEPPER", clue: "A spice or crunchy vegetable that can be sweet or hot." },
    { answer: "BANANA", clue: "A curved yellow tropical fruit rich in potassium." },
    { answer: "CARROT", clue: "A crunchy orange root vegetable." },
    { answer: "BUTTER", clue: "A creamy yellow spread churned from milk or cream." },
    { answer: "COOKIE", clue: "A small, sweet baked treat, often with chocolate chips." },
    { answer: "MUFFIN", clue: "A small, dome-shaped quick bread baked in a cup." },
    { answer: "OMELET", clue: "Beaten eggs cooked flat and folded around fillings." },
    { answer: "SPINACH", clue: "A leafy green vegetable rich in iron." },
    { answer: "AVOCADO", clue: "A creamy green fruit used to make guacamole." },
    { answer: "SPICE", clue: "An aromatic plant substance used to season food." },
    { answer: "ROAST", clue: "To cook food evenly in an oven with dry heat." },
    { answer: "SAUCE", clue: "A liquid or creamy topping served with food for flavor." },
    { answer: "LEMON", clue: "A sour yellow citrus fruit used for juice and zest." },
    { answer: "PASTA", clue: "Italian food made from flour and water, such as spaghetti." },
    { answer: "HONEY", clue: "A sweet golden liquid produced by bees." },
    { answer: "BREAD", clue: "A staple baked food made from flour, water, and yeast." },
    { answer: "SALAD", clue: "A cold dish of mixed raw vegetables and dressing." },
  ],
  "Science & Nature": [
    { answer: "GRAVITY", clue: "The natural force that pulls objects toward Earth." },
    { answer: "OXYGEN", clue: "The essential gas in air that humans breathe." },
    { answer: "ECLIPSE", clue: "An event when one celestial body blocks light from another." },
    { answer: "GLACIER", clue: "A slow-moving river of dense ice on land." },
    { answer: "FOSSIL", clue: "Preserved remains or traces of ancient life in rock." },
    { answer: "CRYSTAL", clue: "A solid whose atoms are arranged in a repeating pattern." },
    { answer: "NEUTRON", clue: "A subatomic particle with no electric charge." },
    { answer: "PROTON", clue: "A positively charged particle in an atom's nucleus." },
    { answer: "ENERGY", clue: "The capacity to do work or cause physical change." },
    { answer: "MAGNET", clue: "An object that attracts iron and steel." },
    { answer: "PLANET", clue: "A large body orbiting a star." },
    { answer: "WEATHER", clue: "Day-to-day conditions of the atmosphere, like rain or wind." },
    { answer: "CLIMATE", clue: "The long-term pattern of weather in a region." },
    { answer: "ATOM", clue: "The basic building block of matter." },
    { answer: "CELL", clue: "The smallest structural unit of a living organism." },
    { answer: "SOLAR", clue: "Relating to energy or light coming from the Sun." },
    { answer: "ORBIT", clue: "The curved path of an object around a star or planet." },
    { answer: "RAINBOW", clue: "A colorful arc in the sky caused by sunlight and rain." },
    { answer: "MINERAL", clue: "A naturally occurring inorganic solid found in rocks." },
    { answer: "VOLCANO", clue: "An opening in Earth's crust that releases magma." },
    { answer: "SPECIES", clue: "A group of similar organisms capable of interbreeding." },
    { answer: "CARBON", clue: "A chemical element present in all known organic life." },
  ],
  "World Travel": [
    { answer: "PASSPORT", clue: "An official document needed to travel to other countries." },
    { answer: "AIRPORT", clue: "A hub where airplanes take off and land." },
    { answer: "LUGGAGE", clue: "Suitcases and bags packed for a journey." },
    { answer: "TICKET", clue: "A pass granting entry onto a train, plane, or bus." },
    { answer: "HOTEL", clue: "A building where travelers pay to stay overnight." },
    { answer: "STATION", clue: "A regular stopping place for trains or buses." },
    { answer: "CRUISE", clue: "A vacation voyage taken on a large passenger ship." },
    { answer: "SAFARI", clue: "An expedition to observe wild animals in their habitat." },
    { answer: "TOURIST", clue: "A person who travels to visit places for pleasure." },
    { answer: "CAPITAL", clue: "The main city where a country's government is located." },
    { answer: "BORDER", clue: "The dividing line between two countries." },
    { answer: "CUSTOMS", clue: "The checkpoint where officials inspect bags entering a country." },
    { answer: "SUBWAY", clue: "An underground electric railway system in a city." },
    { answer: "FERRY", clue: "A boat that carries passengers or vehicles across water." },
    { answer: "HOSTEL", clue: "A budget lodging place with shared rooms for travelers." },
    { answer: "RESORT", clue: "A popular vacation destination with lodging and recreation." },
    { answer: "AVENUE", clue: "A wide city street often lined with trees." },
    { answer: "HARBOR", clue: "A coastal port where ships shelter and unload." },
    { answer: "SOUVENIR", clue: "A keepsake bought to remember a trip." },
    { answer: "MAP", clue: "A flat drawing showing roads, cities, and geography." },
  ],
  "History": [
    { answer: "EMPIRE", clue: "A large group of territories ruled by a single sovereign." },
    { answer: "PHARAOH", clue: "The title of an ancient Egyptian ruler." },
    { answer: "PYRAMID", clue: "A monumental stone tomb built in ancient Egypt." },
    { answer: "KNIGHT", clue: "A medieval armored warrior who served a monarch." },
    { answer: "CASTLE", clue: "A strong stone fortress built in the Middle Ages." },
    { answer: "SCROLL", clue: "A rolled sheet of parchment or papyrus used for writing." },
    { answer: "CHARIOT", clue: "A two-wheeled horse-drawn vehicle used in ancient races." },
    { answer: "TREATY", clue: "A formal written agreement between countries." },
    { answer: "DYNASTY", clue: "A sequence of rulers from the same family." },
    { answer: "COLONY", clue: "A territory settled and governed by a distant country." },
    { answer: "RELIC", clue: "An object surviving from an earlier historical era." },
    { answer: "MONARCH", clue: "A king, queen, or emperor who rules a state." },
    { answer: "CHRONICLE", clue: "A written record of historical events in time order." },
    { answer: "ARMOR", clue: "Metal protective covering worn by soldiers in battle." },
    { answer: "VIKING", clue: "A seafaring Norse explorer and warrior." },
    { answer: "TEMPLE", clue: "An ancient building dedicated to worship or ceremonies." },
    { answer: "COIN", clue: "A stamped piece of metal used as money in ancient and modern trade." },
    { answer: "CROWN", clue: "A jeweled headpiece worn by a king or queen." },
    { answer: "SENATE", clue: "A governing council in ancient Rome and modern republics." },
    { answer: "ANCIENT", clue: "Belonging to the very distant past." },
  ],
};

function buildFallbackCrossword(input: GenerateCrosswordInput): CrosswordData {
  const themeName = input.theme && THEME_WORD_BANKS[input.theme] ? input.theme : "General Knowledge";
  const used = new Set((input.usedAnswers || []).map((w) => w.toUpperCase()));
  const themePool = THEME_WORD_BANKS[themeName] || THEME_WORD_BANKS["General Knowledge"];
  const allOtherEntries = Object.entries(THEME_WORD_BANKS)
    .filter(([k]) => k !== themeName)
    .flatMap(([, v]) => v);

  const unusedTheme = shuffleArray(themePool.filter((e) => !used.has(e.answer.toUpperCase())));
  const usedTheme = shuffleArray(themePool.filter((e) => used.has(e.answer.toUpperCase())));
  const unusedOther = shuffleArray(allOtherEntries.filter((e) => !used.has(e.answer.toUpperCase())));

  const targetCount = input.difficulty === 'beginner' ? 6 : input.difficulty === 'intermediate' ? 8 : 10;
  const candidatePool = [...unusedTheme, ...unusedOther, ...usedTheme].slice(0, Math.max(12, targetCount + 4));

  const wordsForGrid = candidatePool.map((item, idx) => ({
    answer: item.answer.toUpperCase(),
    clue: item.clue,
    direction: (idx % 2 === 0 ? 'across' : 'down') as 'across' | 'down',
  }));

  const { grid, placedClues } = buildGrid(wordsForGrid);
  if (placedClues && placedClues.length >= 4 && grid.length > 0) {
    return {
      theme: themeName,
      clues: placedClues.slice(0, targetCount),
    };
  }

  // Deterministic guaranteed intersecting fallback
  const guaranteed = buildGrid([
    { answer: "PLANET", clue: "A large celestial body orbiting a star.", direction: "across" },
    { answer: "OCEAN", clue: "A vast body of salt water.", direction: "down" },
    { answer: "RIVER", clue: "A large natural stream of water.", direction: "down" },
    { answer: "NATURE", clue: "The physical world, plants, and wildlife.", direction: "across" },
    { answer: "EARTH", clue: "Our home planet.", direction: "down" },
  ]);
  return {
    theme: themeName,
    clues: guaranteed.placedClues || [],
  };
}

export async function generateCrosswordPuzzle(
  input: GenerateCrosswordInput
): Promise<CrosswordData> {
  try {
    const result = await generateCrosswordPuzzleFlow(input);
    return {
      theme: result.theme,
      clues: result.clues,
    };
  } catch (err: any) {
    console.warn('⚠️ AI Crossword Generator failed, using themed word bank fallback:', err?.message || err);
    return buildFallbackCrossword(input);
  }
}
