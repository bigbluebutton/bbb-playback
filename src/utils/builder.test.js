import {
  addAlternatesToThumbnails,
  build,
  buildStyle,
  getAttr,
  getId,
  getNumbers,
  mergeMessages,
} from './builder';

it('merges and sorts messages arrays', () => {
  let chat = [
    { timestamp: 5.1, type: 'chat' },
    { timestamp: 11.9, type: 'chat' },
    { timestamp: 10.1, type: 'chat' },
  ];

  let polls = [
    { timestamp: 4.0, type: 'poll' },
    { timestamp: 16.9, type: 'poll' },
    { timestamp: 10.1, type: 'poll' },
  ];

  let videos = [
    { timestamp: 3.0, type: 'video' },
    { timestamp: 19.0, type: 'video' },
    { timestamp: 12.1, type: 'video' },
  ];


  expect(mergeMessages(chat, polls, videos)).toEqual([
    { timestamp: 3.0, type: 'video' },
    { timestamp: 4.0, type: 'poll' },
    { timestamp: 5.1, type: 'chat' },
    { timestamp: 10.1, type: 'chat' },
    { timestamp: 10.1, type: 'poll' },
    { timestamp: 11.9, type: 'chat' },
    { timestamp: 12.1, type: 'video' },
    { timestamp: 16.9, type: 'poll' },
    { timestamp: 19.0, type: 'video' },
  ]);
});

it('builds style object from a string', () => {
  let value = 'first: 1; second: two; visibility: hidden;';
  expect(buildStyle(value)).toEqual({ first: '1', second: 'two' });

  value = 'first: 1;';
  expect(buildStyle(value)).toEqual({ first: '1' });

  value = 'first: 1';
  expect(buildStyle(value)).toEqual({ first: '1' });

  value = '; second: two;';
  expect(buildStyle(value)).toEqual({ second: 'two' });

  value = 'visibility: hidden;';
  expect(buildStyle(value)).toEqual({});
});

it('gets attributes from a parsed xml node', () => {
  const attr = { first: 1, second: 'two' };

  expect(getAttr({ '$': attr })).toEqual(attr);
  expect(getAttr({ '$': attr, '%': null })).toEqual(attr);
  expect(getAttr({ '%': null })).toEqual({});
  expect(getAttr({})).toEqual({});
});

it('gets a numeric id from a string', () => {
  // Regular
  expect(getId('id1')).toEqual(1);
  expect(getId('1')).toEqual(1);
  expect(getId('id10')).toEqual(10);
  expect(getId('10')).toEqual(10);

  // Mixed
  expect(getId('0id1')).toEqual(1);
  expect(getId('00id11')).toEqual(11);

  // Invalid
  expect(getId('1id')).toEqual(-1);
  expect(getId('i1d')).toEqual(-1);
  expect(getId('id')).toEqual(-1);
  expect(getId('')).toEqual(-1);
  expect(getId()).toEqual(-1);
});

it('gets a numeric array from a string', () => {
  // Integer
  expect(getNumbers('1 2 3')).toEqual([1.0, 2.0, 3.0]);
  expect(getNumbers('1')).toEqual([1.0]);
  expect(getNumbers(' 1 ')).toEqual([1.0]);
  expect(getNumbers('1  2  3')).toEqual([1.0, 2.0, 3.0]);

  // Float
  expect(getNumbers('1.1 2.2 3.3')).toEqual([1.1, 2.2, 3.3]);
  expect(getNumbers('1.1')).toEqual([1.1]);
  expect(getNumbers(' 1.1 ')).toEqual([1.1]);
  expect(getNumbers('1.1  2.2  3.3')).toEqual([1.1, 2.2, 3.3]);

  // Invalid
  expect(getNumbers('')).toEqual([]);
  expect(getNumbers(' ')).toEqual([]);
  expect(getNumbers()).toEqual([]);
});

it('adds slide texts to PNG and tldraw SVG thumbnails', async () => {
  // Built before the tldraw files are loaded, as when this one arrives first
  const alternates = await build('presentation_text.json', {
    presentation: { 'slide-1': 'First slide', 'slide-2': 'Second slide' },
  });

  const thumbnails = addAlternatesToThumbnails([
    { src: 'presentation/presentation/thumbnails/thumb-1.png' },
    { src: 'presentation/presentation/svgs/slide2.svg' },
  ], alternates);

  expect(thumbnails.map(({ alt }) => alt)).toEqual(['First slide', 'Second slide']);
});

it('builds the Excalidraw element states of each slide image', async () => {
  const data = await build('excalidraw.json', {
    bbb_version: '4.0.0',
    format: 'excalidraw',
    formatVersion: 1,
    7: { timestamp: 30, elements: [] },
    5: {
      timestamp: 10,
      elements: [
        { id: 'a', timestamp: 12, undo: -1, element: { id: 'a', type: 'rectangle', version: 1 } },
        { id: 'a', timestamp: 15, undo: 20, element: { id: 'a', type: 'rectangle', version: 2 } },
      ],
    },
  });

  expect(data.map(image => image.id)).toEqual(['5', '7']);
  expect(data[0]).toEqual({
    id: '5',
    timestamp: 10,
    bbb_version: '4.0.0',
    data: [
      { id: 'a', timestamp: 12, clear: -1, element: { id: 'a', type: 'rectangle', version: 1 } },
      { id: 'a', timestamp: 15, clear: 20, element: { id: 'a', type: 'rectangle', version: 2 } },
    ],
  });
});

it('builds nothing from a recording without excalidraw.json', async () => {
  expect(await build('excalidraw.json', null)).toEqual([]);
});
