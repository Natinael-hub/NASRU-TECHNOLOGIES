export type PaidTrainingFormat="E-course"|"Self-paced";
export type PaymentOffer={id:string;course_title:string;course_key:string;format:PaidTrainingFormat;amount_cents:number;currency:string;promotions_allowed:boolean;max_discount_percent:number};
export function normalizedCourseTitle(course:string):string {
 const normalized=course.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 return /^iso(?: iec)? 27001(?: 2022)? lead implementer(?: 2022)?$/.test(normalized)?"iso iec 27001 lead implementer":normalized;
}
export function eligibleIndividualFormat(format:string,participants:number|null):format is PaidTrainingFormat{
 return (participants===null||participants===1)&&(format==="E-course"||format==="Self-paced");
}
export function findPaymentOffer(offers:readonly PaymentOffer[],course:string,format:string,participants:number|null):PaymentOffer|null{
 if(!eligibleIndividualFormat(format,participants))return null;
 const key=normalizedCourseTitle(course);
 return offers.find(o=>o.course_key===key&&o.format===format)||null;
}
export function offerPrice(amount:number,currency="usd"){return new Intl.NumberFormat("en-US",{style:"currency",currency:currency.toUpperCase()}).format(amount/100);}
