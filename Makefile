# Serve the game over HTTP so local assets and emoji images load correctly
PORT ?= 8000
HOST ?= 0.0.0.0

.PHONY: serve audio

serve:
	python3 -m http.server $(PORT) --bind $(HOST)

audio:
	python3 scripts/generate-audio.py
