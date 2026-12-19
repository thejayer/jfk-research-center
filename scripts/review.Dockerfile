FROM ubuntu:24.04
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends python3 python3-numpy python3-pil poppler-utils tesseract-ocr tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*
WORKDIR /work
COPY scripts/inspect_january.py scripts/nara_release_review.py scripts/ocr_january.py scripts/retry_january.py scripts/
COPY data/nara/january-retry.json data/nara/january-candidates.json data/nara/release-2025.tsv data/nara/review-queue.tsv data/nara/
USER 65534:65534
ENTRYPOINT ["python3", "scripts/retry_january.py", "ocr"]
