# How to run FreshLanka_Model_Training.ipynb safely

The notebook has its **own** Python environment, separate from the ML service:

    C:\Users\Asus\Downloads\FreshLanka New\notebook-env

It has the same scikit-learn / numpy / pandas versions as `ML Services\.venv`, plus `ipykernel` for Jupyter.
The ML service's `.venv` is never touched.

## In VS Code

1. Open `ML Services\notebooks\FreshLanka_Model_Training.ipynb`.
2. Top right: **Select Kernel** -> **Python Environments...** -> choose
   `notebook-env (Python 3.11.8)`  (path `...\FreshLanka New\notebook-env\Scripts\python.exe`).
   If it is not listed: **Select Another Kernel... -> Python Environments -> Enter interpreter path** and paste
   `C:\Users\Asus\Downloads\FreshLanka New\notebook-env\Scripts\python.exe`.
   - Do **not** pick `.venv` (the ML service environment). If VS Code asks to install ipykernel, you picked the wrong one: press Cancel.
3. **Run All**. It takes about 3 minutes (step 7 trains the models).

## What it changes

Nothing in the project. The notebook only reads `data/` and `model/`, trains the models in memory, and shows the results.
The only file that changes is the notebook itself (its outputs), when you save it.
