setTimeout(() => {
    console.log("Process still alive after 5 seconds");
}, 5000);

process.on("beforeExit", () => console.log("beforeExit"));
process.on("exit", () => console.log("exit"));