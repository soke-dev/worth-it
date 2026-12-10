import React from 'react'
import { Composition } from 'remotion'
import { Film, FILM_FRAMES } from './film'
import { FPS } from './kit'

export const Root: React.FC = () => <Composition id="Demo" component={Film} durationInFrames={FILM_FRAMES} fps={FPS} width={1920} height={1080} />
