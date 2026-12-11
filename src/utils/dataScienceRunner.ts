import {
  ColabCellResult,
  CodingTestCase,
  TestCaseResult,
} from '../types/exam';
import { getPyodide, normalizeOutput, PyodideInstance } from './codeRunner';

export interface ColabNotebookCell {
  id: string;
  code: string;
  result: ColabCellResult | null;
}

export interface MountedDatasetFile {
  fileName: string;
  content: string;
}

let dsRuntimePromise: Promise<{ pyodide: PyodideInstance; seabornReady: boolean }> | null =
  null;
let lastMountedSignature = '';

const INIT_ENV_PY = `
import os, json, io, sys, ast, base64, traceback, warnings
warnings.filterwarnings("ignore", category=FutureWarning)
warnings.filterwarnings("ignore", category=UserWarning)
os.environ["MPLBACKEND"] = "AGG"
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg", force=True)
import matplotlib.pyplot as plt
try:
    import seaborn as sns
    __ds_seaborn_ok__ = True
except Exception:
    __ds_seaborn_ok__ = False

__ds_ns__ = {"__name__": "__main__", "np": np, "pd": pd, "plt": plt}
if __ds_seaborn_ok__:
    __ds_ns__["sns"] = sns
__ds_charts__ = []

def __ds_flush_open_figs__(err_buf=None):
    for fignum in list(plt.get_fignums()):
        try:
            fig = plt.figure(fignum)
            buf = io.BytesIO()
            fig.savefig(buf, format="png", bbox_inches="tight", dpi=105)
            buf.seek(0)
            b64 = base64.b64encode(buf.read()).decode("ascii")
            __ds_charts__.append("data:image/png;base64," + b64)
        except Exception as fig_exc:
            if err_buf is not None:
                err_buf.write(f"\\n[Chart Render Error] {fig_exc}\\n")
    plt.close("all")

def __ds_show__(*args, **kwargs):
    __ds_flush_open_figs__()

plt.show = __ds_show__
plt.pause = lambda *a, **kw: None
`;

export function sanitizeDatasetFileName(name?: string): string {
  const clean = (name || 'dataset.csv').trim().split(/[\\/]/).pop() || 'dataset.csv';
  return clean.replace(/[^a-zA-Z0-9._-]/g, '_') || 'dataset.csv';
}

export function buildDefaultColabCells(
  datasetFileName?: string,
  customStarterCode?: string
): ColabNotebookCell[] {
  const fileName = sanitizeDatasetFileName(datasetFileName);
  const setupCode = `import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\nimport seaborn as sns\n\ndf = pd.read_csv("${fileName}")\ndf.head()`;

  const taskCode = customStarterCode?.trim()
    ? customStarterCode.trim()
    : `# Perform data cleaning, analysis, and visualization below\n# Tip: Use df.dropna(), df.fillna(), groupby(), plt / sns plots\n`;

  return [
    { id: 'cell_1', code: setupCode, result: null },
    { id: 'cell_2', code: taskCode, result: null },
  ];
}

export function combineColabCells(cells: ColabNotebookCell[]): string {
  return cells
    .map((cell, idx) => `# %% Cell [${idx + 1}]\n${cell.code}`)
    .join('\n\n')
    .trim();
}

export async function ensureDataScienceRuntime(
  onStatus?: (msg: string) => void
): Promise<{ pyodide: PyodideInstance; seabornReady: boolean }> {
  if (dsRuntimePromise) return dsRuntimePromise;

  dsRuntimePromise = (async () => {
    onStatus?.('Loading Python 3.12 WebAssembly runtime...');
    const pyodide = await getPyodide();

    onStatus?.('Loading numpy, pandas & matplotlib...');
    await pyodide.loadPackage(['numpy', 'pandas', 'matplotlib', 'scipy', 'micropip']);

    onStatus?.('Installing seaborn visualization library...');
    await pyodide.runPythonAsync(`
import micropip
try:
    import seaborn
except ImportError:
    try:
        await micropip.install("seaborn")
    except Exception:
        pass
`);

    onStatus?.('Initializing Colab kernel...');
    await pyodide.runPythonAsync(INIT_ENV_PY);
    const seabornReady = Boolean(pyodide.globals.get('__ds_seaborn_ok__'));
    onStatus?.(seabornReady ? 'Colab Kernel Ready' : 'Ready (pandas, numpy, matplotlib)');
    return { pyodide, seabornReady };
  })().catch((err) => {
    dsRuntimePromise = null;
    throw err;
  });

  return dsRuntimePromise;
}

function mountDatasetFiles(
  pyodide: PyodideInstance,
  files: MountedDatasetFile[],
  force = false
) {
  const valid = files.filter((f) => f.content && f.fileName.trim());
  const sig = valid
    .map(
      (f) =>
        `${sanitizeDatasetFileName(f.fileName)}::${f.content.length}::${f.content.slice(0, 48)}`
    )
    .join('|');
  if (!force && sig === lastMountedSignature) return;
  for (const f of valid) {
    pyodide.FS.writeFile(sanitizeDatasetFileName(f.fileName), f.content, {
      encoding: 'utf8',
    });
  }
  lastMountedSignature = sig;
}

export function clearMountedDatasetFilesInVfs(
  pyodide: PyodideInstance,
  fileNames: string[]
) {
  lastMountedSignature = '';
  for (const name of fileNames) {
    try {
      const safe = sanitizeDatasetFileName(name);
      (pyodide.FS as unknown as { unlink?: (p: string) => void }).unlink?.(safe);
    } catch {
      // Ignore if file doesn't exist in VFS
    }
  }
}

export async function resetColabKernel(
  files: MountedDatasetFile[],
  onStatus?: (msg: string) => void,
  unlinkBeforeReset: string[] = []
): Promise<{ seabornReady: boolean }> {
  const { pyodide, seabornReady } = await ensureDataScienceRuntime(onStatus);
  await pyodide.runPythonAsync(`
plt.close("all")
__ds_ns__.clear()
__ds_ns__["__name__"] = "__main__"
__ds_ns__["np"] = np
__ds_ns__["pd"] = pd
__ds_ns__["plt"] = plt
if __ds_seaborn_ok__:
    __ds_ns__["sns"] = sns
__ds_charts__.clear()
`);
  if (unlinkBeforeReset.length > 0) {
    clearMountedDatasetFilesInVfs(pyodide, unlinkBeforeReset);
  }
  mountDatasetFiles(pyodide, files, true);
  return { seabornReady };
}

export async function runColabCell(
  code: string,
  files: MountedDatasetFile[],
  onStatus?: (msg: string) => void
): Promise<ColabCellResult> {
  const start = performance.now();
  const { pyodide } = await ensureDataScienceRuntime(onStatus);
  mountDatasetFiles(pyodide, files, false);

  pyodide.globals.set('__cell_code__', code);

  const rawJson = (await pyodide.runPythonAsync(`
plt.show = __ds_show__
__ds_charts__.clear()
__out_buf__ = io.StringIO()
__err_buf__ = io.StringIO()
__old_out__, __old_err__ = sys.stdout, sys.stderr
sys.stdout = __out_buf__
sys.stderr = __err_buf__

__exit_code__ = 0
__result_text__ = ""
__df_preview__ = None

def __format_df__(df_obj):
    cols = [str(c) for c in list(df_obj.columns)[:25]]
    head_df = df_obj.iloc[:25, :25]
    rows = []
    for row_vals in head_df.itertuples(index=False, name=None):
        rows.append(["NaN" if pd.isna(v) else str(v) for v in row_vals])
    return {
        "columns": cols,
        "rows": rows,
        "totalRows": int(df_obj.shape[0]),
        "totalCols": int(df_obj.shape[1]),
        "truncated": bool(df_obj.shape[0] > 25 or df_obj.shape[1] > 25),
    }

def __inspect_target_df__(var_name, prefix_note):
    obj = __ds_ns__.get(var_name)
    if type(obj).__name__ == "DataFrame":
        return __format_df__(obj), f"{prefix_note} '{var_name}': {obj.shape[0]} rows x {obj.shape[1]} cols"
    return None, ""

try:
    __src__ = (__cell_code__ or "").strip()
    if __src__:
        __tree__ = ast.parse(__src__, mode="exec")
        __suppress_expr__ = __src__.endswith(";")
        if len(__tree__.body) > 0 and isinstance(__tree__.body[-1], ast.Expr) and not __suppress_expr__:
            if len(__tree__.body) > 1:
                __prefix_mod__ = ast.Module(body=__tree__.body[:-1], type_ignores=[])
                exec(compile(__prefix_mod__, "colab_cell.py", "exec"), __ds_ns__)
            __last_node__ = __tree__.body[-1]
            __last_expr__ = ast.Expression(body=__last_node__.value)
            __val__ = eval(compile(__last_expr__, "colab_cell.py", "eval"), __ds_ns__)
            if __val__ is not None:
                if type(__val__).__name__ == "DataFrame":
                    __df_preview__ = __format_df__(__val__)
                else:
                    __txt__ = repr(__val__)
                    __result_text__ = __txt__[:4000]
            elif isinstance(__last_node__.value, ast.Call):
                __fn__ = __last_node__.value.func
                if isinstance(__fn__, ast.Attribute) and isinstance(__fn__.value, ast.Name):
                    __df_preview__, __result_text__ = __inspect_target_df__(__fn__.value.id, "Updated DataFrame")
        else:
            exec(compile(__tree__, "colab_cell.py", "exec"), __ds_ns__)
            if len(__tree__.body) > 0:
                __last_stmt__ = __tree__.body[-1]
                if isinstance(__last_stmt__, ast.Assign) and len(__last_stmt__.targets) > 0:
                    __tgt__ = __last_stmt__.targets[0]
                    if isinstance(__tgt__, ast.Name):
                        __df_preview__, __result_text__ = __inspect_target_df__(__tgt__.id, "Saved DataFrame")
                    elif isinstance(__tgt__, ast.Subscript) and isinstance(__tgt__.value, ast.Name):
                        __df_preview__, __result_text__ = __inspect_target_df__(__tgt__.value.id, "Updated DataFrame")
    __ds_flush_open_figs__(__err_buf__)
except Exception as __exc__:
    __exit_code__ = 1
    traceback.print_exc(file=__err_buf__)
    __err_str__ = str(__exc__)
    __df_ref__ = __ds_ns__.get("df")
    __cols_hint__ = ""
    if type(__df_ref__).__name__ == "DataFrame":
        __cols_hint__ = f" Available columns in df: {list(__df_ref__.columns)}."
    if "df" in __ds_ns__ and __df_ref__ is None:
        __err_buf__.write("\\n[Tip] 'df' is None! Remember df.dropna(inplace=True) modifies df in-place and returns None—never write df = df.dropna(inplace=True). Use df = df.dropna() OR df.dropna(inplace=True).\\n")
    elif isinstance(__exc__, KeyError) and __err_str__ == "'y'" and ("lineplot" in __src__ or "scatterplot" in __src__ or "barplot" in __src__):
        __err_buf__.write(f"\\n[Tip] sns.lineplot / scatterplot / barplot with data=df requires BOTH x and y columns, e.g. sns.lineplot(data=df, x=df.index, y='Score') or sns.lineplot(data=df['Score']).{__cols_hint__}\\n")
    elif isinstance(__exc__, (ValueError, KeyError)) and ("sns." in __src__ or "seaborn" in __err_str__ or "Could not interpret value" in __err_str__):
        __err_buf__.write(f"\\n[Tip] Check column spelling and case (Python is case-sensitive).{__cols_hint__}\\n")
    elif isinstance(__exc__, TypeError) and "sns." in __src__:
        __err_buf__.write("\\n[Tip] Pass named arguments to Seaborn, e.g. sns.boxplot(data=df, x='Score') or sns.boxplot(data=df, x='City', y='Score').\\n")
    elif isinstance(__exc__, AttributeError) and any(k in __err_str__ for k in ["Dropna", "Fillna", "Drop_duplicates", "Head", "Describe"]):
        __err_buf__.write("\\n[Tip] Pandas method names are lowercase: df.dropna(), df.fillna(), df.drop_duplicates(), df.head(), df.describe().\\n")
    elif isinstance(__exc__, NameError) and "'df'" in __err_str__:
        __err_buf__.write("\\n[Tip] 'df' is not loaded yet—run Cell 1 first (or click Run All).\\n")
    elif isinstance(__exc__, FileNotFoundError):
        __err_buf__.write("\\n[Tip] Dataset file not found in Colab runtime yet. Use 'Copy Data' -> 'Paste & Load Dataset' in the left sidebar to mount it first.\\n")
    plt.close("all")
finally:
    sys.stdout, sys.stderr = __old_out__, __old_err__

json.dumps({
    "stdout": __out_buf__.getvalue()[:12000],
    "stderr": __err_buf__.getvalue()[:8000],
    "resultText": __result_text__,
    "dataframe": __df_preview__,
    "charts": list(__ds_charts__[:4]),
    "exitCode": __exit_code__,
})
`)) as string;

  const parsed = JSON.parse(rawJson) as Omit<ColabCellResult, 'executionTimeMs'>;
  return {
    ...parsed,
    executionTimeMs: Math.round(performance.now() - start),
  };
}

export async function runDataScienceTestCases(
  combinedCode: string,
  testCases: CodingTestCase[],
  files: MountedDatasetFile[]
): Promise<TestCaseResult[]> {
  if (testCases.length === 0) return [];
  const { pyodide } = await ensureDataScienceRuntime();

  const results: TestCaseResult[] = [];
  for (const tc of testCases) {
    mountDatasetFiles(pyodide, files, true);
    try {
      pyodide.globals.set('__eval_code__', combinedCode);
      pyodide.globals.set('__eval_stdin__', tc.input);

      const rawJson = (await pyodide.runPythonAsync(`
__eval_out__ = io.StringIO()
__eval_err__ = io.StringIO()
__old_in__, __old_out__, __old_err__ = sys.stdin, sys.stdout, sys.stderr
sys.stdin = io.StringIO(__eval_stdin__ or "")
sys.stdout = __eval_out__
sys.stderr = __eval_err__
__eval_exit__ = 0
__iso_ns__ = {"__name__": "__main__"}
try:
    plt.show = lambda *a, **kw: None
    exec(compile(__eval_code__ or "", "notebook.py", "exec"), __iso_ns__)
except Exception:
    __eval_exit__ = 1
    traceback.print_exc(file=__eval_err__)
finally:
    plt.close("all")
    sys.stdin, sys.stdout, sys.stderr = __old_in__, __old_out__, __old_err__

json.dumps({
    "stdout": __eval_out__.getvalue(),
    "stderr": __eval_err__.getvalue(),
    "exitCode": __eval_exit__,
})
`)) as string;

      const parsed = JSON.parse(rawJson) as {
        stdout: string;
        stderr: string;
        exitCode: number;
      };
      const actualNorm = normalizeOutput(parsed.stdout);
      const expectedNorm = normalizeOutput(tc.expectedOutput);
      const passed = parsed.exitCode === 0 && actualNorm === expectedNorm;

      results.push({
        testCaseId: tc.id,
        isHidden: tc.isHidden,
        passed,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: parsed.stdout,
        ...(parsed.stderr.trim() ? { error: parsed.stderr.trim() } : {}),
      });
    } catch (err) {
      results.push({
        testCaseId: tc.id,
        isHidden: tc.isHidden,
        passed: false,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: '',
        error: err instanceof Error ? err.message : 'Execution failed',
      });
    }
  }

  return results;
}
