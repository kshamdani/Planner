import promptSync from "prompt-sync";

type Task = {
    name: string;
    day: string;
    start: string; 
    end: string;
    category: "study" | "work" | "commute" | "gym" | "school" | "sleep" | "food" | "getting ready" | "other";
}

const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function toMinutes(time: string): number {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
}


function drawDay(startMin: number, endMin: number): string {
    let line = "";
    for (let i = 0; i < 48; i++) {
        const slotStart = i * 30;
        const slotEnd = slotStart + 30;

        line += slotStart < endMin && slotEnd > startMin ? "|" : "_";
    }
    return line;
}

function convertToGraph(task: Task) {
    const day = task.day.toLowerCase().substring(0, 3);
    const startMin = toMinutes(task.start);
    const endMin = toMinutes(task.end);

    if (startMin > endMin) {
  
        const nextDay = days[(days.indexOf(day) + 1) % 7];
        console.log(day);
        console.log(drawDay(startMin, 24 * 60));
        console.log(nextDay);
        console.log(drawDay(0, endMin));
    } else {
        console.log(day);
        console.log(drawDay(startMin, endMin));
    }
}
const prompt = promptSync();

const name = prompt("Enter the task name: ");
const day = prompt("Enter the day of the task: ");
const start = prompt("Enter the start time of the task (HH:MM): ");
const end = prompt("Enter the end time of the task (HH:MM): ");
const category = prompt("Enter the category of the task (study, work, commute, gym, school, sleep, food, getting ready, other): ") as Task["category"];

const newTask = { name, day, start, end, category };
convertToGraph(newTask); 


