// SPDX-License-Identifier: MIT
// Vite create-vite vanilla scaffold, Copyright (c) 2019-present, VoidZero Inc. and Vite contributors.
// Full retained license: docs/THIRD-PARTY-NOTICES.txt (Vite section).
export function setupCounter(element) {
  let counter = 0
  const setCounter = (count) => {
    counter = count
    element.innerHTML = `Count is ${counter}`
  }
  element.addEventListener('click', () => setCounter(counter + 1))
  setCounter(0)
}
