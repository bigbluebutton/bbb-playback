import { withSize } from 'react-sizeme';
import React from 'react';
import {
  defineMessages,
  useIntl,
} from 'react-intl';
import cx from 'classnames';
import {
  Excalidraw,
  convertToExcalidrawElements,
  restoreElements,
} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import {
  useCurrentContent,
  useCurrentIndex,
  useCurrentInterval,
  useLayoutSwap,
} from 'components/utils/hooks';
import { ID } from 'utils/constants';
import storage from 'utils/data/storage';
import { buildFileURL } from 'utils/data';
import { getViewBox } from 'utils/tldraw';
import getCursor from 'components/tldraw_v2/cursor';
import './index.scss';

// Same slide scaling as the live whiteboard (and the tldraw player): the slide is drawn at
// most 1440 x 1080 scene units, and the elements and pan/zoom use those units.
const MAX_IMAGE_WIDTH = 1440;
const MAX_IMAGE_HEIGHT = 1080;
const CURSOR_SIZE = 6;
const SLIDE_ID = 'bbb-playback-slide';
const CURSOR_ID = 'bbb-playback-cursor';

const intlMessages = defineMessages({
  aria: {
    id: 'player.presentation.wrapper.aria',
    description: 'Aria label for the presentation wrapper',
  },
});

const slideFiles = new Map();

// Excalidraw draws images from data URLs: fetch each slide once.
const loadSlide = (url) => {
  if (!slideFiles.has(url)) {
    slideFiles.set(url, fetch(url)
      .then((response) => response.blob())
      .then((blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      })));
  }
  return slideFiles.get(url);
};

const slideElement = (fileId, width, height) => ({
  ...convertToExcalidrawElements([{
    type: 'image', x: 0, y: 0, width, height, fileId,
  }])[0],
  id: SLIDE_ID,
  locked: true,
  status: 'saved',
});

const cursorElement = (x, y) => ({
  ...convertToExcalidrawElements([{
    type: 'ellipse',
    x: x - CURSOR_SIZE / 2,
    y: y - CURSOR_SIZE / 2,
    width: CURSOR_SIZE,
    height: CURSOR_SIZE,
    strokeColor: '#e03131',
    backgroundColor: '#e03131',
    fillStyle: 'solid',
    roughness: 0,
  }])[0],
  id: CURSOR_ID,
});

// The elements on the board at the current time: the latest state of each one shown so far.
const useSceneElements = (slideId) => {
  const { index, interval } = useCurrentInterval(storage.excalidraw);
  return React.useMemo(() => {
    if (index === -1 || slideId === null) return [];
    const image = storage.excalidraw[index];
    if (image.id !== slideId.toString()) return [];
    const latest = new Map();
    interval.forEach((visible, i) => {
      if (visible) latest.set(image.data[i].id, image.data[i].element);
      else latest.delete(image.data[i].id);
    });
    const elements = restoreElements([...latest.values()], null, {
      refreshDimensions: false,
      repairBindings: false,
    });
    return elements.sort((a, b) => {
      if (a.index === b.index) return 0;
      return (a.index ?? '') < (b.index ?? '') ? -1 : 1;
    });
  }, [index, interval, slideId]);
};

const ExcalidrawPresentation = ({ size }) => {
  const intl = useIntl();
  const [api, setApi] = React.useState(null);
  const currentContent = useCurrentContent();
  const currentPanzoomIndex = useCurrentIndex(storage.panzooms);
  const currentSlideIndex = useCurrentIndex(storage.slides);
  const currentCursorIndex = useCurrentIndex(storage.cursor);
  const { showScreenshare } = useLayoutSwap();
  const started = currentPanzoomIndex !== -1;

  const slide = currentSlideIndex === -1 ? null : storage.slides[currentSlideIndex];
  const scaleRatio = slide
    ? Math.min(MAX_IMAGE_WIDTH / slide.width, MAX_IMAGE_HEIGHT / slide.height)
    : 1;
  const elements = useSceneElements(slide ? slide.id : null);
  const { x: cursorX, y: cursorY } = getCursor(currentCursorIndex);

  const {
    x,
    y,
    width: viewboxWidth,
    height: viewboxHeight,
  } = getViewBox(currentPanzoomIndex, scaleRatio);

  let width = (size.height * viewboxWidth) / viewboxHeight;
  let height = size.height;
  if (size.width < width) {
    height = (size.height * size.width) / width;
    width = size.width;
  }

  // The slide, under the elements; loaded before the scene is shown with it.
  const [slideFile, setSlideFile] = React.useState(null);
  React.useEffect(() => {
    if (!slide || !api) return undefined;
    let cancelled = false;
    const url = buildFileURL(slide.src);
    loadSlide(url).then((dataURL) => {
      if (cancelled) return;
      const id = `slide-${slide.id}`;
      api.addFiles([{
        id, dataURL, mimeType: 'image/svg+xml', created: Date.now(),
      }]);
      setSlideFile({
        id,
        width: slide.width * scaleRatio,
        height: slide.height * scaleRatio,
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [api, slide, scaleRatio]);

  React.useEffect(() => {
    if (!api) return;
    const scene = [];
    if (slideFile) scene.push(slideElement(slideFile.id, slideFile.width, slideFile.height));
    scene.push(...elements);
    if (!(cursorX === -1 || cursorY === -1)) scene.push(cursorElement(cursorX, cursorY));
    api.updateScene({ elements: scene });
  }, [api, slideFile, elements, cursorX, cursorY]);

  // The presenter's view box fitted into the player, as the live whiteboard follows it.
  React.useEffect(() => {
    if (!api || !(width > 0) || !(height > 0) || !(viewboxWidth > 0) || !(viewboxHeight > 0)) return;
    const zoom = Math.min(width / viewboxWidth, height / viewboxHeight);
    api.updateScene({
      appState: {
        scrollX: x,
        scrollY: y,
        zoom: { value: zoom },
      },
    });
  }, [api, x, y, width, height, viewboxWidth, viewboxHeight, currentSlideIndex]);

  return (
    <div
      aria-label={intl.formatMessage(intlMessages.aria)}
      className={cx('presentation-wrapper', { inactive: (currentContent !== ID.PRESENTATION && showScreenshare) })}
      id={ID.PRESENTATION}
    >
      {!started
        ? <div className={cx('presentation', 'logo')} />
        : (
          <div
            className={cx('presentation', 'excalidraw-presentation')}
            data-test="excalidrawPlayback"
            style={{
              position: 'absolute',
              width: width < 0 ? 0 : width,
              height: height < 0 ? 0 : height,
            }}
          >
            <Excalidraw
              excalidrawAPI={setApi}
              viewModeEnabled
              zenModeEnabled
              detectScroll={false}
              handleKeyboardGlobally={false}
              initialData={{ appState: { viewBackgroundColor: '#ffffff' } }}
              UIOptions={{
                canvasActions: {
                  changeViewBackgroundColor: false,
                  clearCanvas: false,
                  export: false,
                  loadScene: false,
                  saveAsImage: false,
                  saveToActiveFile: false,
                  toggleTheme: false,
                },
              }}
            />
          </div>
        )}
    </div>
  );
};

const areEqual = () => true;

export default React.memo(withSize({ monitorHeight: true })(ExcalidrawPresentation), areEqual);
