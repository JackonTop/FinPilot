import {vietnamToday} from "./transactions";
import {shiftMonth,isGoalInput,type SavingsGoal} from "./predictive";

export const demoGoalsStorageKey="finpilot.demo.goals.v1";

export function makeDemoGoals(today: string): SavingsGoal[] {
  return [
    {id:"demo-emergency",name:"Quỹ dự phòng",targetVnd:7_000_000,savedVnd:2_000_000,targetDate:shiftMonth(today,3)},
    {id:"demo-laptop",name:"Laptop mới",targetVnd:24_000_000,savedVnd:3_000_000,targetDate:shiftMonth(today,2)},
  ];
}

export function readDemoGoals():SavingsGoal[]{
  const stored=localStorage.getItem(demoGoalsStorageKey);
  if(stored===null){
    const goals=makeDemoGoals(vietnamToday());
    localStorage.setItem(demoGoalsStorageKey,JSON.stringify(goals));
    return goals;
  }
  const list:unknown=JSON.parse(stored);
  if(!Array.isArray(list)||list.some(goal=>!isGoalInput(goal)||typeof (goal as SavingsGoal).id!=="string"))throw Error("Invalid goal storage");
  return list;
}
